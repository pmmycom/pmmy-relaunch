'use client';

import { useEffect } from 'react';

export function ScrollReveal() {
  useEffect(() => {
    const observe = () => {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
      );

      document.querySelectorAll('.reveal:not(.visible)').forEach((el) => {
        observer.observe(el);
      });

      return observer;
    };

    // Run immediately on mount
    const obs1 = observe();

    // Re-run after a brief delay to catch any late-hydrated elements
    const timer = setTimeout(() => {
      obs1.disconnect();
      observe();
    }, 150);

    return () => {
      obs1.disconnect();
      clearTimeout(timer);
    };
  }, []);

  return null;
}
