import { NavLink } from "react-router-dom";
import { cn } from "../../lib/utils";

const navLinks = [
  { to: "/shop", label: "Shop" },
  { to: "/shop?category=tops", label: "Tops" },
  { to: "/shop?category=dresses", label: "Dresses" },
  { to: "/shop?category=trousers-skirts", label: "Trousers & Skirts" },
  { to: "/shop?category=outerwear", label: "Outerwear" },
  { to: "/shop?category=accessories", label: "Accessories" },
  { to: "/about", label: "Our Story" },
];

export function NavLinks() {
  return (
    <nav aria-label="Main navigation" className="flex items-center gap-1 lg:gap-6">
      {navLinks.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            cn(
              "relative px-2 py-2 text-sm font-medium",
              "transition-colors duration-200 ease-out",
              "after:absolute after:bottom-0 after:left-0 after:h-0.5 after:bg-accent after:rounded-full",
              "after:origin-bottom-left after:transition-transform after:duration-300 after:ease-out",
              isActive
                ? "text-accent after:scale-x-100"
                : "text-text/70 hover:text-text after:scale-x-0",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg rounded-md"
            )
          }
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}