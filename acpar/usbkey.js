/**
 * Keys that stay on a USB key. The secret half is made on the device and cannot be read back,
 * so there is no key file to steal. This file never sees it: it asks an SSH agent, the program
 * that already talks to such devices (gpg-agent or OpenSSH's ssh-agent), to sign for it.
 *
 * An SSH agent can also hold ordinary software keys and does not say which are which. Nothing
 * here proves that a key lives on a device: its owner has to know that.
 *
 * Protocol: https://datatracker.ietf.org/doc/html/draft-ietf-sshm-ssh-agent
 */

import net from 'node:net';
import { bytesToHex, DID_PREFIX, hexToBytes, loadKeyFile, publicKeyFromDid, verifyBytes } from './core.js';

const FORMAT = 'acpar-usb-key-v1';
const TYPE = 'ssh-ed25519';
const LIST = 11;
const LIST_ANSWER = 12;
const SIGN = 13;
const SIGN_ANSWER = 14;
const MAX_ANSWER = 256 * 1024;
const LIST_WAIT = 10_000;
// Time to type a PIN or touch the device. A Web Bot Auth signature lives 60 seconds from before
// this wait starts, so half of that is left for the request to arrive.
const SIGN_WAIT = 30_000;
const PIPE = '\\\\.\\pipe\\';

function uint32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

const string = (bytes) => Buffer.concat([uint32(bytes.length), Buffer.from(bytes)]);

/** Reads the length-prefixed fields of an answer, and never past its end. */
function reader(bytes) {
  let at = 0;
  const take = (n) => {
    if (at + n > bytes.length) throw new Error('The SSH agent sent an answer that makes no sense.');
    at += n;
    return bytes.subarray(at - n, at);
  };
  const number = () => take(4).readUInt32BE();
  return { number, string: () => take(number()) };
}

const keyBlob = (publicKey) => Buffer.concat([string(Buffer.from(TYPE)), string(hexToBytes(publicKey))]);

/** Where the SSH agent listens: what you name, then SSH_AUTH_SOCK, then the Windows default. */
export function findAgent(named) {
  const at = named || process.env.SSH_AUTH_SOCK || (process.platform === 'win32' ? `${PIPE}openssh-ssh-agent` : '');
  if (!at) throw new Error('No SSH agent found. Set SSH_AUTH_SOCK, or name it with --agent.');
  // Only this computer. A number or a host would make Node connect over the network.
  const local = typeof at === 'string' && at.startsWith(process.platform === 'win32' ? PIPE : '/');
  if (!local) throw new Error(`The SSH agent must be ${process.platform === 'win32' ? `a pipe, ${PIPE}...` : 'a full path, starting with /'}.`);
  return at;
}

/** Sends one message and returns the body of the answer, which must be of type `expected`. */
function ask(agent, message, expected, wait, refused) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ path: agent });
    let got = Buffer.alloc(0);
    const finish = (error, answer) => {
      clearTimeout(timer);
      socket.destroy();
      if (error) reject(new Error(error));
      else resolve(answer);
    };
    const timer = setTimeout(() => finish('The USB key did not answer in time. Does it want a touch or a PIN?'), wait);
    socket.on('error', (err) => finish(`Could not reach the SSH agent (${err.code || err.message}).`));
    socket.on('close', () => finish('The SSH agent hung up without an answer.'));
    socket.on('data', (chunk) => {
      got = Buffer.concat([got, chunk]);
      if (got.length < 4) return;
      const size = got.readUInt32BE();
      if (size < 1 || size > MAX_ANSWER) return finish('The SSH agent sent an answer that makes no sense.');
      if (got.length < 4 + size) return;
      if (got[4] !== expected) return finish(refused);
      finish(null, got.subarray(5, 4 + size));
    });
    socket.write(string(message));
  });
}

/** The Ed25519 keys an SSH agent offers: [{did, comment}]. Other kinds of key are left out. */
export async function listAgentKeys(agent) {
  const answer = reader(await ask(agent, Buffer.from([LIST]), LIST_ANSWER, LIST_WAIT, 'The SSH agent would not list its keys.'));
  const keys = [];
  for (let left = answer.number(); left > 0; left--) {
    const blob = answer.string();
    const comment = answer.string().toString('utf8').replace(/[^\x20-\x7e]/g, '?').slice(0, 100);
    const publicKey = bytesToHex(blob.subarray(-32));
    if (blob.equals(keyBlob(publicKey))) keys.push({ did: DID_PREFIX + publicKey, comment });
  }
  return keys;
}

async function signWithAgent(agent, publicKey, bytes) {
  const message = Buffer.concat([Buffer.from([SIGN]), string(keyBlob(publicKey)), string(bytes), uint32(0)]);
  const refused = 'The USB key did not sign. Is it plugged in and unlocked?';
  const signature = reader(reader(await ask(agent, message, SIGN_ANSWER, SIGN_WAIT, refused)).string());
  const type = signature.string().toString('latin1');
  const sig = signature.string();
  // Checked here, so that a wrong answer never leaves this computer.
  if (type !== TYPE || !(await verifyBytes(publicKey, bytesToHex(sig), bytes))) {
    throw new Error('The SSH agent returned a signature that does not match this key.');
  }
  return new Uint8Array(sig);
}

/** What to save instead of a key file. It holds no secret. `agent` is kept only if you name one. */
export function usbKeyFile(did, agent) {
  publicKeyFromDid(did);
  return {
    format: FORMAT,
    note: 'No secret in here. It says which key to use on your USB key.',
    did,
    ...(agent ? { agent } : {}),
  };
}

/** Opens either kind of key file: an ordinary one, or one that points to a USB key. */
export async function openKeyFile(file) {
  if (file?.format !== FORMAT) return loadKeyFile(file);
  const publicKey = publicKeyFromDid(file.did);
  const agent = findAgent(file.agent);
  return { did: file.did, publicKey, sign: (bytes) => signWithAgent(agent, publicKey, bytes) };
}
