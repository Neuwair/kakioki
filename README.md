<img width="1900" height="750" alt="Image-1" src="https://github.com/user-attachments/assets/2bafc62d-3de1-4231-8fa0-f7d3d6bb3199" />

# KAKiOKi
A simple, light, fast and secure end-to-end encrypted chat web-application.

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm_Noncommercial_1.0.0-orange.svg)](LICENSE) [![Version](https://img.shields.io/badge/Version-1.0.0-orange.svg)](https://github.com/Neuwair/kakioki) [![Live Demo](https://img.shields.io/badge/Live_Demo-Kakioki-orange)](https://kakioki.vercel.app)
> [!NOTE]
>*The main focus of this project is not only to study, but also to display my skills in application security, backend development, encryption and applied cryptography using Libsodium, not to develop a commercial application. My main field isn't frontend or design, nontheless, I've strived to make the UI as simple as possible.*

## Features
Next.js messaging application built around end-to-end encryption, PostgreSQL, and real-time communication through Ably. Messages are encrypted using Libsodium before being sent, with X25519-derived shared keys and fresh SecretBox nonces. Once sent, they are stored in the database and broadcast through real-time channels, where recipients retrieve and decrypt them.

During account creation, the user's password is used to generate an authentication key and protect their private encryption key. The private key is encrypted before being stored on the server, so it is never stored in its readable form.

Sessions use 7-day HTTP-only JWTs backed by revocable server-side records. Users can also optionally cache their encryption keys locally using IndexedDB. Media files are uploaded and stored on the server, while messages carry encrypted references that allow recipients to retrieve them.

*The application also includes real-time features such as read receipts, online presence, friend and profile updates, and conversation controls. Unit and end-to-end testing are done with Vitest and Playwright, Sentry for monitoring.*

## Screenshots
<img width="1920" height="1080" alt="sc-3" src="https://github.com/user-attachments/assets/968b627d-c9b7-4f4a-8990-869a9d7a6f22" />
<img width="1600" height="1200" alt="sc-1" src="https://github.com/user-attachments/assets/04a4eb26-602a-40fa-96f2-bedaba3fc421" />
<img width="1600" height="1200" alt="sc-2" src="https://github.com/user-attachments/assets/b6358498-d322-4c54-b069-f1529360ad08" />



## Limitations & Known Issues
The app is currently quite limited in regards to chatting; users can't create groups, change their username or ID, add nicknames to their friends, etc. Kakioki lacks much of the basic qualities from more robust and mature commercial messaging applications, though I'm certainly interested in implementing some of these features. I'm currently more focused on the technical aspect of the project and to make sure things work the way they should before creating new features.

### License
Kakioki is licensed under the **PolyForm Noncommercial License 1.0.0**. You are welcome to use, study, modify, and share the project for permitted noncommercial purposes, subject to the license terms. Commercial use requires separate permission from the copyright holder.

See the [`LICENSE`](LICENSE.md) file for the complete terms and conditions.
