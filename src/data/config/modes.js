// The site has two presentations backed by the same content modules.
export const modeConfig = {
  portfolio: {
    id: "portfolio",
    label: "Portfolio Mode",
    path: "/blog",
    icon: "/images/icons/portfolio_icon.png",
    description: "Read my papers, browse projects, or view my CV."
  },
  interactive: {
    id: "interactive",
    label: "Interactive Mode",
    path: "/game-preview/",
    classicPath: "/game/",
    icon: "/images/icons/game_mode_icon.png",
    description: "Walk through the 2.5D district and try traffic experiments."
  }
};
