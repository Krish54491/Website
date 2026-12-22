// the terms of service text, used by the /tos page and the modal on the register page
// public/tos.html is a static copy that can be read with javascript disabled, keep it in sync with this
// a string is a paragraph, a string[] is a bullet list. emails and https:// links get turned into links

export const TOS_DATES = {
  effective: "December 22, 2026",
  updated: "December 22, 2026",
};

export const TOS_INTRO =
  'These terms are an agreement between you and Krish Bharal ("we", "us"), who runs krish544.com, including its games, tools, comments and accounts ("the site"). By using the site or creating an account, you agree to these terms. If you do not agree, do not use the site.';

export const TOS_SECTIONS: { title: string; body: (string | string[])[] }[] = [
  {
    title: "1. What these terms cover",
    body: [
      "These terms cover everything on krish544.com, whether or not you have an account. Dailies IRL has its own terms at https://krish544.com/dailies-irl/tos, which apply to that extension instead.",
      "The site links to other websites and projects, some of them run by other people. Their own terms apply there, and we are not responsible for them.",
    ],
  },
  {
    title: "2. Who can use the site",
    body: [
      "You must be at least 13 years old, or the minimum age to agree to online terms in your country if that is higher. If you are under 18, you need permission from a parent or guardian.",
      "If we learn that someone under 13 has made an account, we will delete it.",
    ],
  },
  {
    title: "3. Your account",
    body: [
      "You can sign up with an email address and password, with a passkey, or later add both. You agree to:",
      [
        "use an email address that belongs to you;",
        "keep your password and passkey private and secure;",
        "not pretend to be someone else, or use a username that is offensive or misleading;",
        "tell us if you think someone else has used your account.",
      ],
      "You are responsible for what happens on your account unless it was caused by our mistake. We may change a username that breaks these terms.",
      "There is currently no automatic way to recover an account. If you lose every way you have to sign in, we may not be able to give you access again.",
    ],
  },
  {
    title: "4. What we collect and why",
    body: [
      "We only collect what the site needs to work:",
      [
        "Account details: your username, your email address if you give one, and when your account was created and last changed.",
        "Sign-in details: a one-way hash of your password made with bcrypt, never the password itself, and your passkey's ID, public key and use count. Your fingerprint, face or PIN never leaves your device.",
        "Comments: what you write, the page it is on and when you posted it. Comments and the username on them are public.",
        "Game scores: your best scores and when you set them. They may be shown publicly with your username if a leaderboard is added.",
        "Moderation: whether an account is banned from commenting.",
        "Messages: the name, email address and message you send with the contact form.",
      ],
      "We use cookies only to keep you signed in and to complete a passkey sign-in. Your browser's local storage also keeps things like scores and your to-do list on your own device. We do not use advertising or tracking cookies.",
    ],
  },
  {
    title: "5. Who handles your information",
    body: [
      "We do not sell your personal information or share it for advertising. These companies handle some of it for us so the site can run:",
      [
        "Cloudflare hosts the site and handles requests to it;",
        "Supabase stores the account, comment and score database;",
        "Resend delivers messages sent with the contact form;",
        "the hosting, email and AI services behind the video tools handle what you give those tools, as explained in section 8.",
      ],
      "Some pages also load images, icons or data straight from other services, such as jsDelivr and PokéAPI. Like any website you visit, they can see your IP address and basic browser details.",
      "We may also share information if the law requires it, or if it is needed to protect someone's safety or the security of the site. No website is perfectly secure, so we cannot guarantee that your information will never be accessed without permission.",
    ],
  },
  {
    title: "6. Deleting your account and your data",
    body: [
      "You can delete your account at any time from the Settings tab of your account page. This permanently removes your account details, comments and scores from our database and cannot be undone.",
      "Copies may stay in our providers' backups or logs for a limited time, and messages you sent us stay in our email until we delete them. You can also ask for a copy of your information, or ask us to correct or delete it, by emailing support@krish544.com.",
    ],
  },
  {
    title: "7. Comments and other things you post",
    body: [
      "What you post belongs to you. By posting it, you give us a free, worldwide, non-exclusive permission to store it, show it on the site and change how it is formatted. That permission ends when it is deleted, apart from any copies in backups.",
      "You are responsible for what you post, and you must have the right to post it. We do not check comments before they appear, and they are not our opinions.",
      "Some words are filtered automatically, and posting the same comment too many times can ban an account automatically. We may remove any comment or stop anyone from commenting.",
    ],
  },
  {
    title: "8. Video tools",
    body: [
      "Only give the video tools videos that you own or have permission to use, and that everyone in them would be okay with you using. Do not use them to impersonate anyone, mislead people or break the law.",
      "Parts of what you submit, such as the transcript and screenshots, are sent to outside AI services, which may use them for training. Do not submit anything private or confidential. Each tool's page explains what is sent and when files are deleted.",
      "Ratings, translations and other AI results can be wrong. Check them yourself before you rely on them.",
    ],
  },
  {
    title: "9. Games and scores",
    body: [
      "Scores are for fun and have no cash value. Do not fake scores, cheat with scripts or send changed data to the site. We may correct, remove or reset any score, and a score may be lost.",
    ],
  },
  {
    title: "10. What you can't do",
    body: [
      "You agree not to:",
      [
        "break any law or anyone else's rights;",
        "post spam, or content that is hateful, harassing, threatening, sexual, or that shares someone's private information;",
        "try to get into another person's account or data, or parts of the site that are not public;",
        "attack, overload or disrupt the site, or try to get around its limits, filters or bans;",
        "use bots or scripts to make accounts, post comments or use the tools in bulk;",
        "upload malware or anything meant to cause harm.",
      ],
      "If you find a security problem, please report it privately to support@krish544.com and do not use it or share it.",
    ],
  },
  {
    title: "11. Who owns the site",
    body: [
      "The site's own code, writing and design belong to Krish Bharal, except for parts that are under their own license. You can use the site for yourself, but you may not copy it and present it as your own.",
      "Pokémon and other characters, names and artwork belong to their owners. This is a fan-made personal site and is not made, endorsed or sponsored by them.",
      "If you think something on the site uses your work without permission, email support@krish544.com with a link to it, a description of your work and a way to contact you, and we will look into it.",
    ],
  },
  {
    title: "12. Ending use",
    body: [
      "You can stop using the site or delete your account at any time. We may remove content, or limit, suspend or delete an account, if you break these terms, if the law requires it or if it is needed to protect the site or other people.",
      "Sections 7, 11, 13, 14, 15, 16 and 18 still apply after you stop using the site.",
    ],
  },
  {
    title: "13. No warranty",
    body: [
      'The site is a free hobby project provided "AS IS" and "AS AVAILABLE", without warranties of any kind, express or implied, including any warranties of merchantability, fitness for a particular purpose, and non-infringement. We do not promise that it will be uninterrupted, error-free or secure, or that anything on it is accurate.',
      "We may change, limit or shut down any part of the site at any time and without notice. Keep your own copy of anything important.",
    ],
  },
  {
    title: "14. Limitation of liability",
    body: [
      "To the fullest extent allowed by law, Krish Bharal will not be liable for any indirect, incidental, special, consequential or punitive damages, or any loss of data, scores, time, profits or goodwill, arising from or related to your use of, or inability to use, the site. In any case, our total liability for any claim related to the site will not be more than the amount you paid us to use it in the 12 months before the claim, which is zero if you have not paid anything.",
      "Some places do not allow some of these limits, so they may not all apply to you. Nothing in these terms limits any rights you have under the law that cannot be waived.",
    ],
  },
  {
    title: "15. If your actions cause a claim against us",
    body: [
      "To the extent allowed by law, if someone makes a claim against Krish Bharal because of something you posted or uploaded, or because you broke these terms or the law, you agree to cover the reasonable costs that result from it.",
    ],
  },
  {
    title: "16. Governing law",
    body: [
      "These terms are governed by the laws of the State of Texas, United States, without regard to its conflict-of-law rules, except where the law where you live gives you the right to use your local laws or courts.",
      "If you have a problem with the site, please email us first so we can try to fix it.",
    ],
  },
  {
    title: "17. Changes to these terms",
    body: [
      'We may update these terms. The new version will be posted at this address with a new "Last updated" date. If you keep using the site after a change takes effect, you accept the new terms. If you do not agree with a change, stop using the site and delete your account.',
    ],
  },
  {
    title: "18. General",
    body: [
      "If any part of these terms can't be enforced, the rest still applies. If we don't enforce a part of these terms, that doesn't mean we give up the right to enforce it later. These terms are the whole agreement between you and us about the site.",
    ],
  },
  {
    title: "19. Contact",
    body: ["Krish Bharal, support@krish544.com, https://krish544.com"],
  },
];
