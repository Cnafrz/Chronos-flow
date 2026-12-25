import React from "react";

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="relative min-h-[100dvh] flex items-center justify-center bg-[#09080e] text-[#F4F4F5] px-4 py-10 overflow-hidden">
      <img
        src="/login-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(60% 55% at 62% 52%, rgba(109, 63, 224, 0.14) 0%, rgba(9, 8, 14, 0.62) 65%, rgba(9, 8, 14, 0.84) 100%)",
        }}
      />

      <div className="relative z-10 w-full max-w-[390px]">
        <div className="flex items-center gap-2.5 mb-7 justify-center">
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-9 w-9 rounded-[10px] object-cover shrink-0"
          />
          <span className="text-[17px] font-heading font-semibold tracking-[-0.02em] text-white">
            ChronosFlow<span className="text-[#a78bfa]">.</span>
          </span>
        </div>

        <div className="cf-glass dark rounded-[22px] p-6 sm:p-7">
          <div className="mb-5">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-white">{title}</h1>
            {subtitle && <p className="text-[13px] text-white/65 mt-1">{subtitle}</p>}
          </div>
          {children}
        </div>

        {footer && (
          <p className="text-center text-[13px] text-white/65 mt-5">{footer}</p>
        )}
      </div>
    </div>
  );
}
