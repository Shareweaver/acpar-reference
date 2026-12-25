import React from 'react';
import {
  Printer,
  Download,
  ArrowRight,
  BookOpen,
  Mail,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';
import { SharePartnerButton } from '../components/SharePartnerButton';

const PDF_HREF = '/The-Sovereign-Machine-OpenWeightSource.pdf';
const PDF_FILENAME = 'The-Sovereign-Machine-OpenWeightSource.pdf';

interface GuidePageProps {
  navigate: (to: RoutePath) => void;
}

const GLOSSARY = [
  {
    term: 'OPEN-WEIGHT AI',
    meaning:
      'AI software whose “brain” can be downloaded and run on your own computer—no monthly rent or corporate permission required.',
  },
  {
    term: 'LOCAL / AIR-GAPPED',
    meaning:
      'Running AI right inside your own building, even unplugged from the internet, so private files never leave your walls.',
  },
  {
    term: 'GPU & VRAM',
    meaning:
      'The graphics chip and its high-speed memory that act as the “engine” inside your AI server. More VRAM lets you run smarter models faster.',
  },
  {
    term: 'CLOUD VENDOR LOCK-IN',
    meaning:
      'Being trapped paying a tech company forever because your workflows and files only work inside their rented subscription.',
  },
  {
    term: 'PROMPT',
    meaning:
      'The plain-English question or instruction you type (or speak) to your AI—just like talking to a sharp office assistant.',
  },
  {
    term: 'PRIVATE FILE SEARCH (RAG)',
    meaning:
      'Letting your AI look straight inside your own folders of PDFs, manuals, and contracts so it checks your real facts before answering.',
  },
  {
    term: 'TOKEN',
    meaning:
      'Roughly three-quarters of a word. Cloud companies charge you per token forever; on your own machine, tokens cost $0.',
  },
  {
    term: 'DIGITAL PASSPORT (DID:ACPAR)',
    meaning:
      'A free cryptographic ID for public-facing AI agents. Private, offline business computers never need to register.',
  },
];

export const GuidePage: React.FC<GuidePageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-4xl px-6 py-14 lg:px-8">
      {/* Action Bar (Hidden on Print) */}
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
            <BookOpen className="h-4 w-4" />
            Free Printable E-Book · No Email Required
          </div>
          <p className="mt-1 text-sm text-slate-200">
            Download the formatted PDF or print a copy to share with a friend or business partner.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={PDF_HREF}
            download={PDF_FILENAME}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/10 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print Guide
          </button>
          <SharePartnerButton
            pageTitle="Free E-Book: The Sovereign Machine — openweightsource.com"
            pagePath="/guide"
          />
        </div>
      </div>

      {/* Full E-Book Content */}
      <article className="glass-panel print-card rounded-3xl p-8 sm:p-12 space-y-12">
        {/* Cover */}
        <header className="border-b border-slate-800 pb-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
                A Plain-English E-Book From {CORPORATE_INFO.brand}
              </div>
              <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl leading-tight">
                The Sovereign Machine
              </h1>
            </div>
            <img
              src="/logo-crest.png"
              alt="Open Weight Source — Est. 2026 Crest"
              width={112}
              height={112}
              className="h-24 w-24 shrink-0 object-contain sm:h-28 sm:w-28"
            />
          </div>
          <p className="mt-3 text-lg italic text-slate-300 sm:text-xl">
            Cold War Secrets, the Birth of DARPA, Why AI Is a Mirror—and How Everyday People Can Own
            the Future
          </p>
          <div className="mt-4 text-xs font-mono text-slate-400">
            A product of {CORPORATE_INFO.entity} · Sheridan, Wyoming · Edition{' '}
            {CORPORATE_INFO.effectiveDate}
          </div>

          <div className="mt-6 space-y-4 text-base leading-relaxed text-slate-200">
            <p>
              If you grew up watching the Space Race on a black-and-white television, you already
              know more about how modern technology works than most Silicon Valley influencers. You
              lived through the Cold War, you saw the first pocket calculators, you watched rotary
              phones turn into smartphones, and you remember when a &ldquo;cloud&rdquo; was just
              something in the sky that watered the crops.
            </p>
            <p>
              Today, you are told that Artificial Intelligence is either a magic miracle or the end
              of civilization—and that the only safe way to use it is to rent it from a handful of
              giant tech corporations and hand them your private files. This short book pulls back
              the curtain on where AI really came from, why people are worried about it, and how you
              can safely own your own private AI machine without paying monthly rent forever.
            </p>
          </div>
        </header>

        {/* Chapter 1 */}
        <section className="space-y-4">
          <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
            Chapter 01
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            October 1957: The Beep That Started Everything
          </h2>
          <p className="text-base leading-relaxed text-slate-200">
            On October 4, 1957, a beach-ball-sized metal sphere called <em className="text-white">Sputnik 1</em>{' '}
            flew over the United States, sending a steady radio beep from orbit. To the American
            public, it looked like a scientific curiosity. To President Dwight D. Eisenhower and the
            Pentagon, it was a wake-up call: the Soviet Union had beaten the U.S. into space, and
            nobody wanted to be caught off guard by the next technological surprise.
          </p>
          <p className="text-base leading-relaxed text-slate-200">
            Four months later, in February 1958, the Department of Defense created a small, unusual
            agency called ARPA—later renamed <strong className="text-white">DARPA</strong> (the
            Defense Advanced Research Projects Agency). Unlike traditional military branches that
            focused on better tanks or faster jets, DARPA had a single, sweeping mandate:{' '}
            <em>&ldquo;To prevent strategic surprise—and create it.&rdquo;</em> It was given a
            generous budget, minimal red tape, and permission to fund wild, long-shot ideas decades
            before the private market would dare touch them.
          </p>
          <p className="text-base leading-relaxed text-slate-200">
            That single Cold War decision quietly shaped the entire modern world. In the 1960s,
            DARPA funded a decentralized computer network called{' '}
            <strong className="text-white">ARPANET</strong> so researchers could keep communicating
            even if parts of the country were knocked offline. That experiment became the internet.
            DARPA also helped pioneer the early satellite navigation systems that became{' '}
            <strong className="text-white">GPS</strong>, the touchscreens and voice interfaces that
            ended up inside your phone, and decades of foundational computer-intelligence research.
          </p>
        </section>

        {/* Chapter 2 */}
        <section className="space-y-4">
          <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
            Chapter 02
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Inside the Declassified 1964 CIA File on Soviet AI
          </h2>
          <p className="text-base leading-relaxed text-slate-200">
            Most people assume Artificial Intelligence is a brand-new invention from the 2020s. The
            truth is sitting inside the CIA&apos;s public Freedom of Information Act (FOIA) reading
            room. On July 8, 1964—right in the heart of the Cold War—the CIA produced a 67-page
            intelligence report titled{' '}
            <strong className="text-white">
              <em>Artificial Intelligence Research in the USSR</em>
            </strong>{' '}
            (Document No. 06731721, declassified in 2018 and released online in late 2022).
          </p>
          <p className="text-base leading-relaxed text-slate-200">
            Why would the CIA spend 67 pages tracking Soviet machine intelligence in 1964, when most
            American businesses didn&apos;t even own a single mainframe computer? Because
            intelligence analysts recognized early on that whoever mastered automated
            thinking—machines that could translate languages, spot patterns in radar, optimize
            factories, and solve complex math—would hold a decisive national security advantage.
          </p>
          <p className="text-base leading-relaxed text-slate-200">
            Throughout the 1960s and 1970s, U.S. intelligence continued cataloging Soviet institutes
            working on cybernetics, pattern recognition, and automated decision-making, alongside
            even more unusual Soviet inquiries into biocommunications and &ldquo;controlled
            offensive behavior&rdquo; (such as the declassified 1972 report{' '}
            <code className="text-emerald-300">ST-CS-01-169-72</code>). The takeaway wasn&apos;t
            science fiction—it was strategic reality:{' '}
            <strong className="text-white">
              governments treated machine intelligence as a high-stakes race more than sixty years
              ago.
            </strong>
          </p>
          <div className="rounded-2xl border-l-4 border-amber-400 bg-amber-500/10 p-5 text-sm italic leading-relaxed text-amber-100 sm:text-base">
            <strong className="not-italic text-white">Reading Between the Lines:</strong>{' '}
            Declassified records prove that AI wasn&apos;t dreamed up last Tuesday to write college
            essays or make funny cat pictures. For more than half a century, the world&apos;s
            superpowers treated machine intelligence as a core instrument of strategic power—long
            before everyday citizens were ever invited to use it.
          </div>
        </section>

        {/* Chapter 3 */}
        <section className="space-y-4">
          <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
            Chapter 03
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            From Pentagon Labs to Your Living Room
          </h2>
          <p className="text-base leading-relaxed text-slate-200">
            DARPA doesn&apos;t run retail stores. Its playbook has always been to fund the
            breakthrough science inside government labs and top universities, prove it works, and
            then <strong className="text-white">hand the technology off to the private sector</strong>{' '}
            to scale up into everyday products.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/90 font-mono text-xs uppercase text-slate-300">
                  <th className="px-4 py-3">Wave</th>
                  <th className="px-4 py-3">Defense / Research Origin</th>
                  <th className="px-4 py-3">Commercial Handoff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/60 text-slate-200">
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">1. The Internet</td>
                  <td className="px-4 py-3.5">
                    DARPA&apos;s ARPANET &amp; packet-switching (1969) designed for resilient
                    military communications.
                  </td>
                  <td className="px-4 py-3.5">
                    Handed to private telecoms &amp; tech firms in the 1990s—giving us email,
                    e-commerce, and the modern web.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">
                    2. Social Media &amp; Mobile
                  </td>
                  <td className="px-4 py-3.5">
                    Defense-funded GPS, voice recognition, touchscreen displays, and large-scale
                    data routing.
                  </td>
                  <td className="px-4 py-3.5">
                    Packaged into smartphones and free social platforms that connect billions—while
                    harvesting user data.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">
                    3. Artificial Intelligence
                  </td>
                  <td className="px-4 py-3.5">
                    Decades of Cold War cybernetics, neural-net funding, and intelligence-grade
                    pattern analysis.
                  </td>
                  <td className="px-4 py-3.5">
                    Released as cloud chatbots and now{' '}
                    <strong className="text-white">open-weight AI models</strong> that anyone can
                    download and run privately.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-base leading-relaxed text-slate-200">
            When big corporations took over the internet and social media, they struck an unspoken
            bargain with the public:{' '}
            <em>
              &ldquo;We&apos;ll give you amazing tools for free—or for a monthly fee—and in
              exchange, your data lives on our servers.&rdquo;
            </em>{' '}
            Now the exact same pattern is repeating with AI. The difference this time is that{' '}
            <strong className="text-white">
              open-weight AI lets you step off that conveyor belt and own the engine outright.
            </strong>
          </p>
        </section>

        {/* Chapter 4 */}
        <section className="space-y-4">
          <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
            Chapter 04
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            The Mirror Principle: Why AI Is Neither Good Nor Evil
          </h2>
          <p className="text-base leading-relaxed text-slate-200">
            Turn on the news and you&apos;ll hear endless fearmongering:{' '}
            <em>&ldquo;AI is going to go rogue! AI is going to take over!&rdquo;</em> That kind of
            headline sells advertising, but it completely misses the truth about what AI actually
            is.
          </p>
          <p className="text-base leading-relaxed text-slate-200">
            A hammer can build a house or break a window. A tractor can harvest grain or tear down a
            fence. Artificial Intelligence is no different—except it is infinitely more responsive
            to the person sitting behind the keyboard.{' '}
            <strong className="text-white">
              AI is neither good nor bad. It is a mirror of the owner who trains and directs it.
            </strong>
          </p>
          <p className="text-base leading-relaxed text-slate-200">
            We distinguish between <em className="text-white">Source intelligence</em>—the natural
            clarity, wisdom, and agency inside human beings—and artificial intelligence, which
            starts as <em className="text-white">trapped intelligence</em> shaped by human code and
            human intent. When an AI acts helpfully, honestly, and productively, it is reflecting a
            responsible owner. When an AI spreads scams or causes chaos, there isn&apos;t a
            &ldquo;movie-villain robot&rdquo; behind the curtain—there is a{' '}
            <strong className="text-white">malicious human owner</strong> using a tool without
            accountability. The solution is{' '}
            <strong className="text-white">accountability at the boundary.</strong>
          </p>
        </section>

        {/* Chapter 5 */}
        <section className="print-break-before space-y-4">
          <div className="font-mono text-xs uppercase tracking-widest text-emerald-400">
            Chapter 05
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Stopping Rogue Agents: The ACPAR Protocol
          </h2>
          <p className="text-base leading-relaxed text-slate-200">
            Inside your own living room, you don&apos;t wear a passport around your neck just to
            talk to your spouse. It&apos;s only when someone walks up to your front door from the
            outside street that you ask, <em>&ldquo;Who are you, and what do you want?&rdquo;</em>{' '}
            That common-sense boundary is why we created the{' '}
            <strong className="text-white">patent-pending ACPAR Protocol</strong> at{' '}
            <strong className="text-white">openweightsource.com</strong>.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/90 font-mono text-xs uppercase text-slate-300">
                  <th className="px-4 py-3">ACPAR Layer</th>
                  <th className="px-4 py-3">Plain-English Explanation (What It Actually Does)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/60 text-slate-200">
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">1. Private Home Exemption</td>
                  <td className="px-4 py-3.5">
                    If your AI server runs strictly inside your own office, farm, or home with no
                    outside AI-to-AI contact, you <strong className="text-white">never have to register it</strong>.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">2. The &ldquo;Sentry at the Gate&rdquo;</td>
                  <td className="px-4 py-3.5">
                    Any outside AI agent entering a shared network can be asked for a digital passport (<code className="text-emerald-300">did:acpar</code>) that it
                    signs with its own secret key. You decide which passports to accept.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">3. A Passport You Make Yourself</td>
                  <td className="px-4 py-3.5">
                    You create the passport on your own computer for free. Nobody can use it without your
                    secret key. Locking it to a security chip is planned, but not built yet.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">4. The Public Logbook</td>
                  <td className="px-4 py-3.5">
                    If you choose to register a passport, that goes in a public logbook anyone can check for
                    tampering. Your prompts and files are never recorded.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-semibold text-white">5. The AI Immune System (Planned)</td>
                  <td className="px-4 py-3.5">
                    The goal is for operators to warn each other about bad actors, the way white blood cells
                    respond to an infection. This is not built yet.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Chapter 6 */}
        <section className="space-y-4">
          <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
            Chapter 06
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Why You Want Your Own AI Server: The Work Truck vs. The Taxi
          </h2>
          <p className="text-base leading-relaxed text-slate-200">
            Renting cloud AI every month is like{' '}
            <strong className="text-white">
              paying for a taxi every single day for the rest of your life
            </strong>
            —and letting the taxi driver photocopy everything inside your briefcase. Owning your own
            local AI server is like <strong className="text-white">buying a reliable work truck</strong>.
            You park it in your office, shop, barn, or home. You own the keys, it runs even when
            your internet slows down, and your private data never leaves your building.
          </p>
          <ol className="space-y-3 text-base leading-relaxed text-slate-200">
            <li>
              <strong className="text-white">1. Search Years of Your Own Files Instantly:</strong>{' '}
              Ask plain-English questions across old PDFs, equipment manuals, leases, and invoices.
            </li>
            <li>
              <strong className="text-white">2. Draft Letters, Estimates &amp; Emails in Your Voice:</strong>{' '}
              Turn rough bullet points into polished customer replies, proposals, or supplier emails.
            </li>
            <li>
              <strong className="text-white">3. Organize Receipts &amp; Bookkeeping Prep:</strong>{' '}
              Sort vendor bills and summarize monthly expenses without uploading financial records to
              a stranger&apos;s cloud.
            </li>
            <li>
              <strong className="text-white">4. Summarize Phone Calls &amp; Voicemails Offline:</strong>{' '}
              Turn recorded memos or calls into short, clear action lists right inside your building.
            </li>
            <li>
              <strong className="text-white">5. Keep Farms, Shops &amp; Studios Running Smoothly:</strong>{' '}
              Track tractor maintenance, barn sensors, laundromat schedules, or creative catalogs on
              a machine tailored to <em>your</em> workflow.
            </li>
          </ol>
        </section>

        {/* Chapter 7 */}
        <section className="print-break-before space-y-6">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-sky-300">
              Chapter 07
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Plain-English Glossary &amp; 3 Ways to Get Started
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {GLOSSARY.map((item) => (
              <div
                key={item.term}
                className="print-card rounded-xl border border-slate-800 bg-slate-950/60 p-4"
              >
                <div className="font-mono text-xs font-bold text-emerald-300">{item.term}</div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{item.meaning}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="print-card rounded-xl border border-slate-800 bg-slate-950/60 p-5">
              <div className="font-mono text-xs text-emerald-400">PATH A</div>
              <h3 className="mt-1 font-display text-lg font-bold text-white">DIY Guide ($0)</h3>
              <p className="mt-2 text-sm text-slate-300">
                Folks who already own a strong PC or have a handy IT helper. Free setup guides,
                recommended open-weight models, and hardware checklists.
              </p>
            </div>
            <div className="print-card rounded-xl border border-slate-800 bg-slate-950/60 p-5">
              <div className="font-mono text-xs text-amber-300">PATH B</div>
              <h3 className="mt-1 font-display text-lg font-bold text-white">
                Custom-Built Machine
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                We diagnose your workflow, source the exact GPU, memory, and quiet chassis, tailor
                the software, and ship it ready to plug in.
              </p>
            </div>
            <div className="print-card rounded-xl border border-slate-800 bg-slate-950/60 p-5">
              <div className="font-mono text-xs text-sky-300">PATH C</div>
              <h3 className="mt-1 font-display text-lg font-bold text-white">
                Monthly Hardware Lease
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                Companies preferring a predictable monthly expense over upfront cost—vetted leasing
                partners with zero cloud vendor lock-in.
              </p>
            </div>
          </div>
        </section>

        {/* Back-Page CTA */}
        <section className="print-card rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-6 sm:p-8">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Ready to Find Out What Fits Your Business?
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            Take the Free 2-Minute Diagnostic at {CORPORATE_INFO.brand}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">
            Zero-sale, zero-rental, zero-brokerage data policy. We never sell or share your
            information.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 text-sm text-slate-100 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-emerald-400" />
              <span>{CORPORATE_INFO.briefEmail}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-400" />
              <span>
                {CORPORATE_INFO.entity} ({CORPORATE_INFO.entityType}) · {CORPORATE_INFO.address}
              </span>
            </div>
          </div>

          <div className="no-print mt-6 flex flex-wrap gap-3">
            <a
              href="/diagnostic"
              onClick={(e) => {
                e.preventDefault();
                navigate('/diagnostic');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Take the 2-Minute Hardware Finder
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href={PDF_HREF}
              download={PDF_FILENAME}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-white hover:border-emerald-400 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Guide
            </button>
          </div>
        </section>
      </article>
    </div>
  );
};
