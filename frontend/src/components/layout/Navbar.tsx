import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "../../lib/utils";
import { SkipLink } from "./SkipLink";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";
import { Hamburger } from "./Hamburger";
import { MobileMenu } from "./MobileMenu";
import { SearchOverlay } from "./SearchOverlay";
import { CartButton } from "./CartButton";
import { AccountMenu } from "./AccountMenu";
import { AnnouncementBar } from "./AnnouncementBar";

export function Navbar() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const hamburgerButtonRef = useRef<HTMLButtonElement>(null);
  const menuWasOpenRef = useRef(false);

  // Return focus to the menu button whenever the mobile menu closes.
  useEffect(() => {
    if (menuWasOpenRef.current && !mobileMenuOpen) {
      hamburgerButtonRef.current?.focus();
    }
    menuWasOpenRef.current = mobileMenuOpen;
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const threshold = 24;

      if (currentScrollY > threshold) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }

      if (currentScrollY > lastScrollY && currentScrollY > 100 && !mobileMenuOpen && !searchOpen) {
        setHidden(true);
      } else {
        setHidden(false);
      }

      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [mounted, lastScrollY, mobileMenuOpen, searchOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  if (!mounted) {
    return (
      <header className="fixed top-0 left-0 right-0 z-50 bg-bg/95 backdrop-blur-sm border-b border-border">
        <div className="container-main">
          <div className="flex items-center justify-between h-16 lg:h-14">
            <Logo size="md" />
            <div className="hidden lg:flex items-center gap-8">
              <NavLinks />
            </div>
            <div className="flex items-center gap-4">
              <CartButton />
              <AccountMenu />
            </div>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      <SkipLink />
      <AnnouncementBar />
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-50 bg-bg/95 backdrop-blur-sm border-b border-border",
          "transition-all duration-300 ease-out",
          scrolled && "shadow-subtle",
          hidden && "-translate-y-full",
          !hidden && "translate-y-0"
        )}
      >
        <div className="container-main">
          <div className="flex items-center justify-between h-16 lg:h-14">
            <div className="flex items-center gap-4 lg:gap-0">
              <Hamburger
                ref={hamburgerButtonRef}
                className="lg:hidden pl-2"
                isOpen={mobileMenuOpen}
                ariaControls="mobile-menu"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              />
              <Logo size="md" className="lg:mx-auto" />
            </div>

            <nav className="hidden lg:flex items-center gap-8 lg:mx-auto lg:order-first lg:ml-12">
              <NavLinks />
            </nav>

            <div className="flex items-center gap-2 lg:gap-4">
              <button
                className="hidden sm:flex p-2 rounded-md bg-transparent border-0 text-text hover:text-accent hover:bg-muted-light transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg min-h-[44px] min-w-[44px]"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                aria-expanded={searchOpen}
                aria-controls="search-overlay"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>

              <CartButton />

              <AccountMenu />
            </div>
          </div>
        </div>
      </header>
      {/* Overlays must live OUTSIDE <header>: its backdrop-filter and
          translate animation create a containing block that would confine
          any fixed-position descendant to the 64px header box. */}
      <MobileMenu
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="h-16 lg:h-14" aria-hidden="true" />
    </>
  );
}