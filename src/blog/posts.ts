// ─────────────────────────────────────────────────────────────────────────────────────────────
// HOW TO PUBLISH A NEW POST
//   1. Copy an entry in PUBLISHED below, give it a new `slug` (the page address), `title`, `tag`, and body.
//   2. Set `published` to the real date: '2026-11-04' (day included) or '2026-11' (month only).
//   3. Optional: `excerpt` (the short preview). If you leave it out, the first paragraph is used.
//   4. If the topic was listed in UPCOMING, delete that line. Save, merge, done: the post appears on the blog
//      home, gets its own page, and is added to the sitemap and RSS feed automatically at the next build.
// Body blocks:  { type: 'p', text }  paragraph      { type: 'h', text }   section heading
//               { type: 'table', caption, head: ['Question','Short answer'], rows: [[q, a], ...] }  small table (start every post with one)
//               { type: 'diagram', id: 'journey' | 'seen' | 'steps' | 'modes', caption }  picture (see diagrams.tsx)
//               { type: 'ul', items: [...] }  bullet list   { type: 'quote', text }  pull quote   { type: 'tip', text }  highlighted tip
// Inside text you can use **bold**, `code` and [link text](https://example.com).
// ─────────────────────────────────────────────────────────────────────────────────────────────

export type PostBlock =
  | { type: 'p'; text: string }
  | { type: 'h'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'tip'; text: string }
  | { type: 'table'; caption?: string; head: [string, string]; rows: [string, string][] }
  | { type: 'diagram'; id: 'journey' | 'seen' | 'steps' | 'modes'; caption?: string }

export type Post = {
  slug: string
  tag: string
  readTime?: string
  published: string // 'YYYY-MM-DD' or 'YYYY-MM'
  title: string
  excerpt?: string
  body: PostBlock[]
}

export type Upcoming = { title: string; tag: string; blurb: string }

export const PUBLISHED: Post[] = [
  {
    slug: 'one-key-opened-every-teams-logins',
    tag: 'Security',
    readTime: '7 min read',
    published: '2027-01-05',
    title: 'One key used to open every team’s saved logins. Here is how we fixed it, and the part we can’t',
    excerpt:
      'Each workspace now locks its saved logins with its own key, and every audit entry is chained to the one before it. What that protects, what it does not, and how you can check it yourself.',
    body: [
      {
        type: 'table',
        caption: 'At a glance',
        head: ['Question', 'Short answer'],
        rows: [
          [`What changed?`, `Each workspace now has its own key for the saved logins to your databases. Before, one key locked everyone's.`],
          [`Can the owner change the key?`, `Yes. The owner can rotate it. Every saved login is re-locked, and the old key is destroyed only if every login moved cleanly.`],
          [`Can someone quietly edit the audit log?`, `An edit or a deleted entry in the middle is now detectable. You can run the check yourself from the audit page.`],
          [`Is this end-to-end encryption?`, `No. Our servers still read your data while a job runs. That is how cleaning works.`],
          [`What is still a single point?`, `A master key still opens every workspace key. A stolen master key is still a bad day.`],
        ],
      },
      {
        type: 'p',
        text: `Until now, every saved database login on The God's Tool was locked with the same key. If you added a MySQL password for your finance team, it sat next to the passwords of every other team, all behind one lock. That is a common way to build a first version. It is also the thing a careful buyer asks about in the first five minutes, and the honest answer was "yes, one key."`,
      },
      {
        type: 'p',
        text: `We changed it. This post explains how, in plain words, and then spends more time on what the change does **not** do, because that is the part most security posts skip.`,
      },
      { type: 'h', text: 'What was wrong with one key' },
      {
        type: 'p',
        text: `One key means one exposed key opens everything. If a single key leaked, every team's saved logins were at risk, and no team could change the key for itself alone. It is the same reason hotels do not cut one key for every room.`,
      },
      { type: 'h', text: 'What we built' },
      {
        type: 'ul',
        items: [
          `**A key per workspace.** When a workspace saves its first login, we make a fresh key for it. That key is itself locked by our master key and stored separately from your logins. A login saved by team A cannot be opened with team B's key, so an encrypted login copied into the wrong record stays shut. We test this directly.`,
          `**Rotation by the owner.** The workspace owner can make a new key. We re-lock every saved login with it, one by one. If any single login cannot be moved (say someone edited it at that moment), we keep the old key alive and tell you which one. Nothing is lost half-way.`,
          `**A chained audit log.** Every entry in your audit log now stores a fingerprint of itself and of the entry before it. Edit one entry, delete one from the middle, and the chain no longer lines up. A "Verify log" button on the audit page checks the whole chain and tells you where it breaks.`,
          `**Removal is immediate.** When you remove someone from a workspace, they lose access on their very next request. We have a test that adds a person, shows them the workspace's sources, removes them, and checks they see nothing.`,
        ],
      },
      { type: 'h', text: 'How the audit chain works, in one picture' },
      {
        type: 'p',
        text: `Think of pages in a notebook where each page starts by copying a short code from the bottom of the page before. Tear out page 7 and page 8's opening code no longer matches anything. Rewrite a line on page 5 and its own code stops matching. You do not need to read the whole notebook to know something was touched. The code is a SHA-256 fingerprint, the same kind of check used to verify software downloads.`,
      },
      {
        type: 'tip',
        text: `After you run "Verify log", the page shows a short checkpoint code. Save it somewhere outside our system, like an email to yourself. If you ever need to prove that nothing before that point was changed, that code is your proof, and we cannot change it.`,
      },
      { type: 'h', text: 'What this does not protect you from' },
      {
        type: 'p',
        text: `This is the section we would want to read if we were buying.`,
      },
      {
        type: 'ul',
        items: [
          `**It is not end-to-end encryption.** To clean your data, our servers have to read it while the job runs. If you need a system where even the provider can never see your rows, this is not that, and we will not pretend it is.`,
          `**The master key still exists.** Workspace keys are locked by one master key. Per-workspace keys limit the damage if one workspace's key leaks. They do not help if the master key itself is stolen.`,
          `**It does not fix an app bug that shows one team another team's record.** The server opens a record with that record's own workspace key, so the login would still open. Permission checks are what stop that, and they are separate from this change.`,
          `**Destroying a key does not erase old backups.** When a key is destroyed we remove it from the live database. A database backup taken earlier may still hold it. So we do not claim that rotating "makes old data unreadable forever." Doing that properly needs a hardware key service, and it is on our list.`,
          `**A person with full access to the database and our code could rebuild the chain.** The fingerprints stop quiet edits, but someone who can rewrite every entry and every fingerprint could in theory do it. That is exactly why the checkpoint you keep outside our system matters. With it, a rebuild gets caught. We tested this case too.`,
          `**Older audit entries are not covered.** Entries written before this change have no fingerprint. The check counts them and says so, rather than calling them verified.`,
          `**It has not had an outside audit yet.** We tested it hard ourselves, 45 checks on the key and log code alone. That is not the same as an independent review, and we plan to get one before we say more.`,
        ],
      },
      { type: 'h', text: 'Where the idea came from' },
      {
        type: 'p',
        text: `We asked an AI to research how modern teams protect data in transit and at rest, then read the result with a skeptical eye. Much of it was sound but too heavy: it described a full end-to-end scheme that does not fit a tool whose whole job is reading your rows. We kept the parts that fit (separate keys per team, keys you can rotate, a log that shows tampering, access that ends when membership ends) and left out the rest. Where a claim in that research was unverified, we did not use it.`,
      },
      { type: 'h', text: 'What is next' },
      {
        type: 'ul',
        items: [
          `Two-person approval for dangerous actions like deleting a source or rotating a key.`,
          `Scheduled key rotation, and expiry dates for contractors.`,
          `Moving the master key into a hardware key service, which is what would make a "destroyed key" claim honest for backups too.`,
          `An outside security review, with a summary we can publish.`,
        ],
      },
      {
        type: 'quote',
        text: `A security page that lists only what is protected is marketing. The useful half is what is not.`,
      },
      {
        type: 'p',
        text: `If you run a team on The God's Tool, open the audit page and press "Verify log". If you are the workspace owner, you will also find the key status and the rotate button. And if you find a hole in anything above, write to us at contact@thegodstool.com. We would rather hear it from you first.`,
      },
    ],
  },
  {
    slug: 'pdf-to-excel-wrong-numbers-bank-statements',
    tag: 'Data quality',
    readTime: '6 min read',
    published: '2026-11-03',
    title: 'Why PDF to Excel gets bank statements wrong, and how to check yours',
    excerpt:
      'A bad PDF conversion looks like a clean spreadsheet. Here is what goes wrong, why "98% accurate" is not good enough for money, and a balance check you can run in Excel in a minute.',
    body: [
      {
        type: 'table',
        caption: 'At a glance',
        head: ['Question', 'Short answer'],
        rows: [
          [`Why do converted bank statements have wrong numbers?`, `A PDF holds letters at positions on a page, not a table. The converter has to guess which letters make a cell.`],
          [`What goes wrong most often?`, `Debit and credit swapped, wrapped lines read as new rows, numbers split in two, and rows lost at page breaks.`],
          [`Why is 98% accurate not enough?`, `On a 300 row statement that is about 6 wrong rows, and they look normal.`],
          [`How can I check a statement?`, `The previous balance, plus the credit, minus the debit, must equal this row's balance. An Excel formula is below.`],
          [`What can the check not catch?`, `Errors that still add up, and statements with no running balance, such as most credit card statements.`],
          [`Does this tool do the check?`, `Yes, for text bank statement PDFs with a running balance. Scanned files are refused.`],
        ],
      },
      {
        type: 'p',
        text: `The worst thing about a bad PDF conversion is that it looks fine. You get a tidy spreadsheet with dates in one column, amounts in another, and nothing flashing red. The wrong number is in there somewhere, and you find it when the totals don't match, which might be next week or never.`,
      },
      { type: 'h', text: 'What actually goes wrong' },
      {
        type: 'p',
        text: `A PDF doesn't contain a table. It contains letters at positions on a page, and a converter has to work out which letters belong in which cell. A statement is easy for a person and awkward for software, because the columns are only lined up by eye. The usual failures, all of which show up in people's questions online:`,
      },
      {
        type: 'ul',
        items: [
          `A debit lands in the credit column, or the other way round, so the sign of a transaction flips.`,
          `A long description wraps onto a second line and gets treated as a new row, or swallows the next one.`,
          `A number is split in two. One [Acrobat user](https://community.adobe.com/questions-9/adobe-export-pdf-not-converting-to-excel-properly-1317305) found that the export split numbers across cells and merged other columns into one long cell.`,
          `A row disappears at a page break, usually the first one on the new page.`,
          `The file converts but the accounting software refuses it. One person on [CAclubindia](https://www.caclubindia.com/experts/t-pri-6-0-import-bk-stat-in-excel-xslx-csv-csd-says-invalid-format-2954924.asp) converted a statement to CSV and XLSX and got "not a valid format" each time. The advice was to remove blank rows and merged cells and force one date format by hand.`,
        ],
      },
      { type: 'h', text: 'Why "98% accurate" is not good enough' },
      {
        type: 'p',
        text: `Say a tool gets 98% of rows right. On a 300 row statement that is about six wrong rows, and as one developer who builds these tools [puts it](https://dev.to/mainbook/the-hardest-part-of-parsing-bank-statements-isnt-the-parsing-356j), they look completely normal. You can't spot them by scrolling.`,
      },
      {
        type: 'p',
        text: `It gets worse with how accuracy is usually measured. A recent [benchmark of 21 PDF parsers](https://arxiv.org/html/2603.18652v2) found that the standard scoring methods barely noticed errors like a lost decimal point (1.12 turning into 112) or a dropped minus sign. Those are exactly the errors that matter when the numbers are money. Even the best parsers in that test made mistakes, and the authors conclude that accurate table extraction from PDFs is still unsolved. Their test used tables from research papers, not bank statements, so treat it as a warning about the method, not a ranking for your bank.`,
      },
      { type: 'h', text: 'The statement already knows the answer' },
      {
        type: 'p',
        text: `A bank statement prints a running balance after every row. That means it can check itself: the previous balance, plus this row's credit, minus this row's debit, has to equal this row's balance. If a number was misread, that sum breaks on that row. A developer who wrote about [exactly this approach](https://dev.to/hongwei_wang/your-pdf-bank-statement-parser-is-wrong-somewhere-balance-checks-tell-you-where-3b8j) points out that it also tells you what kind of mistake it was. Swapping two neighbouring digits always changes a number by a multiple of 9, so a gap divisible by 9 is a good sign that two digits were swapped.`,
      },
      {
        type: 'p',
        text: `A real example from our own testing: we planted an error in a test statement, so that a balance printed as 227,052.98 where the maths said 272,052.98. The gap is 45,000, which is divisible by 9, and the next row also failed to follow from it. That pointed at the balance on that row, and it was right.`,
      },
      { type: 'h', text: 'Run the check yourself in Excel' },
      {
        type: 'p',
        text: `You don't need our tool for this. Put Debit in column D, Credit in column E and Balance in column F, with your first transaction in row 3. In G3 type:`,
      },
      { type: 'p', text: `\`=ROUND(F2+E3-D3-F3,2)\`` },
      {
        type: 'p',
        text: `Fill it down. Every row that shows 0 is consistent with the row above it. Anything else is a row to look at. To see whether it might be swapped digits, put this in H3:`,
      },
      { type: 'p', text: `\`=IF(G3=0,"",IF(MOD(ROUND(ABS(G3)*100,0),9)=0,"digits swapped?","check"))\`` },
      {
        type: 'p',
        text: `If your statement lists the newest transaction first, swap the order: the row below is the earlier one. Also check the first row against the opening balance, and the last row against the closing balance printed on the statement.`,
      },
      { type: 'h', text: 'What this check cannot catch' },
      {
        type: 'p',
        text: `A balance check proves the numbers are consistent with each other, not that they are right. If an amount and its balance were both misread in a way that still adds up, it passes. A statement with no running balance, which is most credit card statements, gives you nothing to check against. Two identical fees on the same day are fine on a statement with balances, and impossible to tell from a duplicate without them.`,
      },
      {
        type: 'p',
        text: `So the check shrinks the problem a lot, from "any of 300 rows might be wrong" to "these three need a look", but it doesn't replace looking at the PDF for those three.`,
      },
      { type: 'h', text: 'What we built' },
      {
        type: 'p',
        text: `We turned this into a tool. You drop in a statement PDF, every row gets a tick or a flag from the balance check, and the PDF page opens next to the table with the doubtful row outlined, so you can fix it in a few seconds. It reads the PDF's own text on our server without an AI service, and it refuses scanned files instead of guessing at digits. The details, including what it can't do, are on the [bank statement PDF to Excel page](/bank-statement-pdf-to-excel.html).`,
      },
      {
        type: 'tip',
        text: `Whatever you use, ask one question of any converter: how will I know which rows are wrong? If the answer is "it is very accurate", add your own check.`,
      },
      {
        type: 'p',
        text: `Related: the [bank statement PDF to Excel guide](/bank-statement-pdf-to-excel.html) shows the balance check in the tool, the [PDF table to Excel or CSV guide](/pdf-table-to-excel-csv.html) covers other PDFs, and you can [try a PDF table or CSV free with no sign-up](/try.html).`,
      },
    ],
  },
  {
    slug: 'is-my-data-safe',
    tag: 'Security',
    readTime: '5 min read',
    published: '2026-08',
    title: 'Is my data actually safe on this platform?',
    body: [
      {
        type: 'table',
        caption: 'At a glance',
        head: ['Question', 'Short answer'],
        rows: [
          [`Where does my data stay?`, `Your database stays where it is. Rows pass through our server while a job runs.`],
          [`Do you keep a copy?`, `Working copies sit in temporary storage until cleared. A CSV you add as a source is kept until you remove it.`],
          [`What does the AI receive?`, `In Private Mode: your instruction, column names and a summary of each column. Never your rows.`],
          [`Can sample rows be shared?`, `Only if a workspace admin turns it on. It is off by default.`],
          [`How does a database behind a firewall connect?`, `A small connector opens an outbound, encrypted connection. You open no port. It is read-only unless an admin allows writes.`],
          [`What should I do first?`, `Test on a dummy table, and use a database user with the fewest permissions that still works.`],
        ],
      },
      {
        type: 'p',
        text: `If you're about to connect a real database, the question is simple: what happens to my data once I do? Short answer: your database stays where it is, rows pass through our server while a job runs, and we don't keep a copy of them. Here is what that means in practice, and where the limits are.`,
      },
      { type: 'h', text: 'What we store, and what we do not' },
      {
        type: 'p',
        text: `We store your account details (name, email, hashed password), your connection settings and the cleaning steps you save. A CSV you add as a source is kept until you remove it, and working copies of tables sit in temporary server storage while jobs run. That is the same wording as our [privacy policy](/privacy.html), which is the document to rely on if the two ever differ.`,
      },
      {
        type: 'p',
        text: `One thing worth knowing: rows do pass through our server while a query or a pipeline runs. They are not invisible to the server: a working copy sits in temporary storage until it is cleared, so treat our server as a place your data does pass through.`,
      },
      { type: 'h', text: 'Where the AI fits' },
      {
        type: 'p',
        text: `In the default private mode, the AI gets your instruction, the column names and a structural summary. It does not get your rows. A workspace admin can switch on sample sharing, and the app shows which mode you are in. If you never turn it on, no sample rows are shared.`,
      },
      { type: 'h', text: 'How a database behind a firewall connects' },
      {
        type: 'p',
        text: `Most databases sit behind a firewall, and that should stay as it is. You don't open a port. A small connector runs on a machine that can already reach the database and opens an outbound, encrypted connection to us. Queries travel through it, run on your database, and the results come back the same way.`,
      },
      {
        type: 'p',
        text: `The one-click option is the default: run one command and that machine becomes the connector. It is read-only unless an admin allows writes. There is also a step-by-step setup if you want to control each part yourself.`,
      },
      { type: 'h', text: 'Before you use the real thing' },
      {
        type: 'ul',
        items: [
          `Test on a dummy table or a throwaway sheet first. You will see what it profiles, what it flags and what it suggests, with nothing at stake.`,
          `Run the connector on a machine that stays on, such as a server. If it stops, the connection drops until you start it again.`,
          `Treat the connection token like a password. Don't paste it into chat or commit it to a repository. Anyone holding it can pretend to be your connector.`,
          `Use a database user with the fewest permissions that still does the job. Read-only is enough for profiling and checking.`,
        ],
      },
      {
        type: 'p',
        text: `The 14-day trial needs no card, so you can do all of this before paying. If something here doesn't match what you see in the app, tell us. We'd rather fix the page than have you guess.`,
      },
      {
        type: 'p',
        text: `Related: [how AI cleaning works without seeing your data](/blog/how-ai-cleaning-keeps-your-data-private), the [privacy policy](/privacy.html), the table of [where your data goes](/about.html) and the [FAQ](/faq.html).`,
      },
    ],
  },
  {
    slug: 'how-ai-cleaning-keeps-your-data-private',
    tag: 'Privacy',
    readTime: '6 min read',
    published: '2026-11-01',
    title: 'How AI cleaning works without ever seeing your data',
    excerpt: `You type "remove duplicate customers" and your file gets cleaned. Here's what happens in between, with pictures, and why the AI never reads a single row.`,
    body: [
      {
        type: 'table',
        caption: 'At a glance',
        head: ['Question', 'Short answer'],
        rows: [
          [`Does the AI see my rows?`, `No, not in the default Private Mode.`],
          [`What does it get instead?`, `Your sentence, the column names, and a short description of each column's shape.`],
          [`What does it write?`, `A small recipe of cleaning steps. We check it and run it on our side, on your full file.`],
          [`What if the recipe is unsafe?`, `Anything beyond tidying a table is refused, and you see a plain message.`],
          [`What do I give up?`, `The AI cannot see values, so a typo fix like Mumbay to Mumbai needs you to name the values.`],
          [`Can sample sharing be turned on?`, `An admin can switch it on for the whole workspace. It is off until they do.`],
          [`What is still sent?`, `The sentence you type and your column names. Keep personal details out of both.`],
        ],
      },
      {
        type: 'p',
        text: `You type "remove duplicate customers", press send, and a few seconds later the file is clean. It feels a bit like magic, and magic makes careful people nervous. Where did my file go? Who read it? Fair questions. This post answers them with pictures, so you don't need to know anything technical.`,
      },
      {
        type: 'p',
        text: `The short version: **the AI that helps you clean never gets your rows.** It gets your instruction and a description of what kind of columns you have. That's all.`,
      },
      { type: 'h', text: 'What happens when you ask for a clean-up' },
      {
        type: 'p',
        text: `Five things happen, and only one of them involves the AI. Look at the picture below, then we'll go through it.`,
      },
      {
        type: 'diagram',
        id: 'steps',
        caption: 'Five steps from request to clean file. The AI only takes part in step 3.',
      },
      {
        type: 'p',
        text: `First, you type what you want in plain English. Our server then looks at your table and writes a short description of each column. Only now does the AI get involved: it reads your sentence and that description, and writes a small set of cleaning instructions, a recipe. We check the recipe and run it on your full file. Then you download the result.`,
      },
      { type: 'h', text: 'Where your file actually goes' },
      {
        type: 'p',
        text: `Think of three places. Your computer, our servers, and the AI. The full file travels from you to our servers, and no further.`,
      },
      { type: 'diagram', id: 'journey', caption: 'Green is your full data. Pink is the only thing the AI receives.' },
      {
        type: 'p',
        text: `The AI sits at the bottom of that picture for a reason: all it does is write the recipe. The cooking, meaning the actual cleaning of your rows, happens on our side.`,
      },
      { type: 'h', text: 'What "a description of your columns" really means' },
      {
        type: 'p',
        text: `This is the part people ask about most, so here's a real example. Say your file has names, emails and salaries. We don't send "Anna Smith, anna@mail.com, 82,000". We send something closer to "a text column that looks like Aaaa Aaaaa", "an email column", "a whole number column". The AI learns the shape of the data, not the data.`,
      },
      {
        type: 'diagram',
        id: 'seen',
        caption: 'Top: what is in your file. Bottom: everything the AI is told about it.',
      },
      {
        type: 'p',
        text: `Why does shape matter at all? Because a recipe for dates looks different from a recipe for phone numbers. Knowing that a column holds dates written like 03/04/1990 is enough to write a good date fix. Knowing whose birthday it is adds nothing.`,
      },
      { type: 'h', text: 'Do you just trust whatever the AI sends back?' },
      {
        type: 'p',
        text: `No. The recipe is treated like a note from a stranger. Before we run it we read it, and we refuse anything that tries to do more than tidy a table: reading other files, reaching the internet, running system commands, or looping forever. A recipe that passes runs inside a tight box on our server. One that doesn't is thrown away, and you see a plain "this rule couldn't be applied" message.`,
      },
      {
        type: 'tip',
        text: `A recipe can only change the table you gave it. It has no way to look at anyone else's data, because it never gets access to anything else.`,
      },
      { type: 'h', text: 'What you give up' },
      {
        type: 'p',
        text: `Because the AI can't see your values, some jobs get harder. Fixing typos in a city column is the classic one: the AI doesn't know your column contains "Bombay" and "Mumbay" unless you say so. The easy fix is to name them in your instruction, like "change Bombay and Mumbay to Mumbai". Everything that works from structure, such as removing duplicates, trimming spaces, fixing date formats, filling blanks and converting numbers stored as text, works the same as before.`,
      },
      { type: 'h', text: 'The optional switch' },
      {
        type: 'p',
        text: `Some teams would rather have better results on value-based fixes and are happy to let the AI see a few sample rows. So there's a switch. **Private mode is on by default.** An admin can turn it off for the whole workspace, and turn it back on whenever they like. If you never touch it, the AI never sees a row.`,
      },
      { type: 'diagram', id: 'modes', caption: 'The two modes side by side. Private mode is the default.' },
      { type: 'h', text: 'What we do still send' },
      {
        type: 'p',
        text: `Two things, so nobody is surprised. The sentence you type is sent exactly as you wrote it, so don't paste personal details into it. And column names are sent, so a column called "diagnosis" tells the AI that a column called "diagnosis" exists. If a name itself is sensitive, rename it before you upload.`,
      },
      {
        type: 'p',
        text: `The AI behind the feature is Claude, made by Anthropic. We say so in the app and in our [privacy policy](/privacy.html), and we send it only what's described above.`,
      },
      { type: 'h', text: 'Check it yourself' },
      {
        type: 'p',
        text: `Open the AI window in the app. Under the input box there's a line saying whether private mode is on, and what gets sent. Everything in this post is also written down in the [privacy policy](/privacy.html). If something there ever disagrees with what you see, tell us at contact@thegodstool.com and we'll fix it.`,
      },
      {
        type: 'p',
        text: `Related: [Is my data actually safe on this platform?](/blog/is-my-data-safe) covers the rest, the [FAQ](/faq.html) has short answers, and you can [try one file with no sign-up](/try.html) to see what the tool does.`,
      },
    ],
  },
]

// Topics you plan to write. They show as "Coming soon" cards. Kept empty until the posts exist.
export const UPCOMING: Upcoming[] = []
// ── helpers ─────────────────────────────────────────────────────────────────────────────────────
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function formatDate(published: string): string {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(published)
  if (!m) return published
  const month = MONTHS[Number(m[2]) - 1] || ''
  return m[3] ? `${Number(m[3])} ${month} ${m[1]}` : `${month} ${m[1]}`
}

export function plain(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1')
}

export function wordCount(p: Post): number {
  const words = p.body.map(b => ('text' in b ? b.text : 'items' in b ? b.items.join(' ') : b.caption || '')).join(' ')
  return plain(words).split(/\s+/).filter(Boolean).length
}

export function readTimeOf(p: Post): string {
  return p.readTime || `${Math.max(1, Math.round(wordCount(p) / 200))} min read`
}

export function excerptOf(p: Post): string {
  if (p.excerpt) return p.excerpt
  const first = p.body.find(b => b.type === 'p') as { text: string } | undefined
  const t = plain(first?.text || '')
  if (t.length <= 170) return t
  return t.slice(0, 170).replace(/\s+\S*$/, '') + '…'
}

export function headingId(text: string): string {
  return plain(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Newest first. Posts dated in the future are held back until their date, so you can prepare ahead. */
export function listPublished(now = new Date()): Post[] {
  const today = now.toISOString().slice(0, 10)
  return PUBLISHED.filter(p => (p.published.length === 7 ? p.published + '-01' : p.published) <= today).sort((a, b) =>
    a.published < b.published ? 1 : a.published > b.published ? -1 : 0
  )
}

export function findPost(slug: string): Post | undefined {
  return listPublished().find(p => p.slug === slug)
}
