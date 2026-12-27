# EEZY password recovery template

The recovery screen supports legacy PKCE email links as well as one-time recovery codes. To make recovery work across the installed app and email browsers without consuming a link during email security scanning, update only the **Reset password** template in EEZY's Supabase Authentication > Emails page:

Subject: EEZY password reset code

HTML:
```html
<h2>Reset your EEZY password</h2>
<p>Enter this one-time code in EEZY to choose a new password:</p>
<p style="font-size:28px;font-weight:600;letter-spacing:4px">{{ .Token }}</p>
<p>Return to the EEZY recovery screen and select “I have a reset code”. The code is valid for a limited time and can only be used once.</p>
<p>If you did not request a password reset, ignore this message. Never share your code or password.</p>
```

Do not change the signup confirmation template, email verification enforcement, SMTP credentials or rate limits. Verify a full reset with an authorised disposable/owner test account after the template is saved. Never paste a real OTP or password into GitHub.
