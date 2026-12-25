import { useRef } from "react";
import { motion } from "framer-motion";
import { useLocation, useOutlet } from "react-router-dom";

const ROUTE_ORDER = [
  "/",
  "/calendar",
  "/weekly",
  "/goals",
  "/notes",
  "/partner",
  "/analytics",
  "/settings",
  "/account",
  "/pricing",
];

function getRouteIndex(pathname) {
  const idx = ROUTE_ORDER.indexOf(pathname);
  return idx === -1 ? ROUTE_ORDER.length : idx;
}

export default function PageTransition() {
  const location = useLocation();
  const outlet = useOutlet();
  const prevIndexRef = useRef(getRouteIndex(location.pathname));
  const currentIndex = getRouteIndex(location.pathname);

  let direction = 0;
  if (currentIndex > prevIndexRef.current) direction = 1;
  else if (currentIndex < prevIndexRef.current) direction = -1;
  prevIndexRef.current = currentIndex;

  return (
    <motion.div
      key={location.pathname}
      initial={{
        opacity: 0,
        x: direction > 0 ? 22 : direction < 0 ? -22 : 0,
        y: direction === 0 ? 6 : 0,
        scale: 0.992,
      }}
      animate={{
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
      }}
      transition={{
        x: { type: "spring", stiffness: 300, damping: 30, mass: 0.8 },
        y: { type: "spring", stiffness: 300, damping: 30, mass: 0.8 },
        scale: { type: "spring", stiffness: 300, damping: 30, mass: 0.8 },
        opacity: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
      }}
      className="will-change-[transform,opacity]"
    >
      {outlet}
    </motion.div>
  );
}
