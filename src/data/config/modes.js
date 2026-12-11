// The site has two presentations backed by the same content modules.
export const modeConfig = {
  portfolio: {
    id: "portfolio",
    label: "Portfolio Mode",
    path: "/blog",
    icon: "/images/icons/portfolio_icon.png",
    description: "Browse the academic profile, research, projects, and creative work in a clear portfolio format."
  },
  interactive: {
    id: "interactive",
    label: "Interactive Mode",
    path: "/game-preview/",
    classicPath: "/game/",
    icon: "/images/icons/game_mode_icon.png",
    description: "Explore the same profile and research in a retro 3D district."
  }
};
