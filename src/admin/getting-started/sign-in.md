---
title: Sign-in & password
description: How you get into the admin, how you change your password, what to do if you forgot it and when the session ends.
---

# Sign-in & password

You sign in to the admin with the account the platform team gave you. It is separate from a customer account on the store.

## What you see

The sign-in page has two fields, **Email Address** and **Password**, and a **Log in** button. A second step then asks for a six-digit code from an app on your phone. After signing in you land on the [Dashboard](/admin/getting-started/dashboard).

## Tasks

### Sign in

1. Open your store's admin address. For a store at `your-store.gr` it is `https://api.your-store.gr/admin/`. Keep it as a bookmark: the store's own address does not open the admin.
2. Enter your email and password.
3. Click **Log in**.
4. Enter the six-digit code your authenticator app shows and click **Verify and log in**.

Every account needs the code, whatever its role. Signing in works only if your account is a member of this store's team and your membership is **Active**. See [Roles & team](/admin/getting-started/roles-and-team).

### Set up the second step, once

At your first sign-in, after the password, the page asks you to connect an authenticator app: an app on your phone that shows a new six-digit code every 30 seconds, such as Google Authenticator, Microsoft Authenticator or the password manager you already use.

1. Open the app on your phone and scan the code on the page. If you cannot scan it, type the secret shown below it into the app.
2. Enter the six-digit code the app shows and click **Verify and continue**.
3. The page shows ten recovery codes, once. Copy or download them, and keep them somewhere other than your phone.
4. Click **I have saved them, continue**. You are signed in.

### I lost my phone, or I have a new one

- **You have your recovery codes:** sign in with your password and enter one of them in place of the app's code. Each works once.
- **You have neither the app nor a recovery code, or you want to connect a new phone:** ask the platform team to reset your second step. At your next sign-in the page asks you to set it up again.
- **Your phone was stolen:** also [change your password](#change-your-password). That signs out every other device.

### Change your password

1. Click your name at the bottom of the sidebar.
2. Click **Change password**.
3. Enter the old password and the new one twice.

The change signs out every other device you use. The device you are on stays signed in.

### I forgot my password

1. On the sign-in page, click **Forgotten your password or username?**.
2. Enter the email of your account and click **Send the link**.
3. Open the email. It comes in the store's language and its link works once, for one hour.
4. Choose the new password twice and click **Change my password**.
5. Sign in with the new password.

The page says the same thing whether or not the address has an account, so it reveals nothing to a stranger. It sends a link only to an active team account that may sign in to this store. A link that was used, has expired or is for another store is refused; ask for a new one. Asking too often in a short time is refused for a while.

The reset does not sign you in, and it does not change your authenticator app: the code is asked for afterwards as usual.

### Too many wrong passwords

Wrong passwords are counted, and after too many the sign-in page answers **Too many failed sign-in attempts. Try again later.** Even the right password is refused while that message shows.

- When the platform can tell where an attempt comes from (the usual case on your store's address), five wrong passwords for one account from the same place (the same internet connection) within 15 minutes lock that account from that place only. You and your colleagues can still sign in from anywhere else.
- Wrong passwords for one account add up across every place: after 50 within 15 minutes the account is locked everywhere. When the platform cannot tell where attempts come from, this is the only limit on the account.
- Twenty wrong passwords from one place within 15 minutes, whatever the accounts, lock that place for every account.

The lock ends 15 minutes after the first wrong attempt. Trying again while it lasts does not make it longer.

To get back in at once, reset your password with **Forgotten your password or username?** (see above). The reset lifts the lock on your account. It does not lift a lock on the place itself (twenty wrong passwords from your connection, for any accounts): that one ends on its own when its 15 minutes are up. Your platform team can also unlock your account.

### "Sign-in is temporarily unavailable"

If the page says **Sign-in is temporarily unavailable, try again shortly.**, the platform cannot count sign-in attempts for a moment and refuses every sign-in on purpose, so nobody can guess passwords while the count is down. Wait a few minutes and try again. If it lasts, [contact support](/admin/help/contact-support).

### Sign out

Click your name at the bottom of the sidebar, then **Log out**.

### Sign out a device you no longer control

Change your password. That signs out every other device.

## Things to know

- A session ends two weeks after you sign in, even if you keep working in the admin.
- Use a strong password you do not use anywhere else, and give every person their own account: a shared account would need one phone for everybody.
- After five wrong codes, further tries are refused (**Too many wrong codes. Try again in a few minutes.**) until 15 minutes have passed since the first code you tried.
- A customer account cannot get into the admin, even with the same email as yours.
- When a colleague leaves, untick **Active** on their membership. They lose access on their next click.
- You change the admin language from your account menu (Greek or English). It changes only your own view.

## Related

- [Roles & team](/admin/getting-started/roles-and-team)
- [When to contact support](/admin/help/contact-support)
- [FAQ](/admin/faq)
