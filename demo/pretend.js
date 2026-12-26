/*
 * The demo at /demo: the real owner page, with this pretend server behind it instead of a gate.
 * Everything happens inside the visitor's own browser. Nothing is sent, and a reload starts over.
 */
const pretend = (() => {
  const HOUR = 3_600_000;
  const now = Date.now();
  let stopped = false;
  const HOURS = { yellow: 72, red: 24 };
  let color = { color: 'green', until: null };
  const setColor = (name) => { color = { color: name, until: HOURS[name] ? Math.floor(Date.now() / 1000) + HOURS[name] * 3600 : null }; };
  let asks = [{
    id: 'ask-1', method: 'POST', path: '/api/pull', text: '{"model":"pretend-model:large"}', challenge: 'AAAA',
    agent: 'did:acpar:pretend-HomeworkHelper', yourName: 'homework-helper', callsItself: '',
  }];
  const agents = [
    { id: 'did:acpar:pretend-HomeworkHelper', name: 'homework-helper', held: false },
    { id: 'did:acpar:pretend-InvoiceSorter', name: 'invoice-sorter', held: false },
  ];
  let models = [
    { id: 'small', name: 'pretend-model:small', size: 7e8 },
    { id: 'strange', name: 'pretend-strange-name:latest', size: 1e8 },
  ];
  const alerts = [{
    title: 'A model name looks like one left by an intruder', time: now - HOUR, about: 'pretend-strange-name:latest',
    advice: 'This is a pretend danger. On a real server you would read here what to do. Try deleting this model under "Models".',
  }];
  const prepared = new Map();
  const named = (id) => agents.find((a) => a.id === id)?.name;
  const hold = (id, held) => agents.filter((a) => id === '*' || a.id === id).forEach((a) => { a.held = held; });

  const COMMANDS = {
    hold: (id) => [`Shut out the agent "${named(id)}". It stays out until you let it back in.`, () => { hold(id, true); return 'The agent is shut out.'; }],
    release: (id) => id === '*'
      ? ['Let all agents back in.', () => { stopped = false; hold('*', false); return 'All agents may work again.'; }]
      : [`Let the agent "${named(id)}" back in.`, () => { hold(id, false); return 'The agent may work again.'; }],
    'delete-model': (id) => {
      const { name } = models.find((m) => m.id === id);
      return [`Delete the model "${name}" from this pretend server.`, () => { models = models.filter((m) => m.id !== id); return `${name} was deleted.`; }];
    },
    color: (name) => [`Go ${name === 'green' ? 'back' : 'down'} to ${name}.`, () => { setColor(name); return `Your pretend server is on ${name}.`; }],
    button: (name) => [`Run your button "${name}".`, () => `${name}: done.`, 'Hello from the pretend server.'],
  };

  const calls = {
    start: () => ({ challenge: 'AAAA', devices: ['demo'] }),
    login: () => ({ session: 'demo' }),
    waiting: () => ({ waiting: asks, stopped, color, alerts }),
    status: () => ({ ai: true, onSeconds: 4 * 86_400 + (Date.now() - now) / 1000, freeDisk: 373e9, buttons: ['Say hello'], agents, models, canDelete: true }),
    answer({ id, answer }) {
      const ask = asks.find((r) => r.id === id);
      asks = asks.filter((r) => r !== ask);
      if (answer === 'block') hold(ask.agent, true);
      if (answer === 'yes') models = [...models, { id: 'large', name: 'pretend-model:large', size: 4.1e9 }];
    },
    stop() { stopped = true; asks = []; hold('*', true); },
    raise({ color: name }) { setColor(name); },
    prepare({ command, about }) {
      const [text, act, said = ''] = COMMANDS[command](about);
      const id = String(prepared.size);
      prepared.set(id, { act, said });
      return { id, text, challenge: 'AAAA' };
    },
    run({ id }) {
      const { act, said } = prepared.get(id);
      return { done: true, text: act(), said };
    },
  };
  // Copies, as from a real server.
  return async (name, data) => JSON.parse(JSON.stringify({ ok: true, ...calls[name](data) }));
})();
