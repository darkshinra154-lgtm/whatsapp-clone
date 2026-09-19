# WhatsApp Landing Page Clone

A polished, front-end recreation of the WhatsApp marketing landing page. Built as a React learning project, it pairs the familiar WhatsApp-inspired visual language with reusable page sections, responsive-minded Tailwind utilities, and a small interactive feature menu.

> **Unofficial project.** This repository is not affiliated with, endorsed by, or maintained by WhatsApp or Meta. WhatsApp names, logos, and externally hosted visual assets belong to their respective owners.

## Highlights

- A full landing-page experience: navigation, hero, feature storytelling, calls, groups, privacy, expression, business, and footer.
- Fixed top navigation with hover states and a toggleable **Features** panel.
- Carefully composed visual sections using Tailwind CSS utility classes.
- Iconography provided by `react-icons`.
- Accessible image `alt` text throughout the primary page content.

## Built with

- [React 18](https://react.dev/)
- [Create React App](https://create-react-app.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [React Icons](https://react-icons.github.io/react-icons/)

## Getting started

### Prerequisites

Install a current LTS release of [Node.js](https://nodejs.org/). npm is included with Node.js.

### Install and run

```bash
git clone https://github.com/SajjadZd/whatsapp-clone.git
cd whatsapp-clone
npm install
npm start
```

The development server opens at [http://localhost:3000](http://localhost:3000). Changes to files in `src/` reload automatically.

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Starts the local development server. |
| `npm test` | Runs the test suite in interactive watch mode. |
| `npm run build` | Creates an optimized production build in `build/`. |
| `npm run eject` | Exposes the Create React App configuration. This cannot be undone. |

## Project structure

```text
src/
├── components/
│   ├── navbar.js              # Navigation and Features-panel interaction
│   ├── msgprivateComp.js      # Hero / private-messaging section
│   ├── usersconversation.js   # Introductory conversation section
│   ├── interfaceComp.js       # Feature and product storytelling sections
│   └── infoCompp.js           # Footer
├── pages/
│   └── landingpg.js           # Composes the landing page
├── App.js                     # Application entry component
└── index.css                  # Tailwind directives
```

## Customization

- **Content:** Update the copy in the component files under `src/components/`.
- **Styling:** Tailwind’s content paths and theme extension point live in `tailwind.config.js`.
- **Sections:** Add, remove, or reorder landing-page blocks in `src/pages/landingpg.js`.
- **Images:** The current design uses images served from WhatsApp domains. For a standalone deployment, replace them with assets you have permission to use and preferably host them locally in `public/`.

## Notes

This project is front-end only: it does not implement authentication, real-time messaging, calls, encryption, or a backend service. Its purpose is to explore layout composition and interaction design in React.

## License

No license file is currently included. Add a license before redistributing or accepting contributions.
