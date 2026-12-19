import React from "react";

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-transparent px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="flex items-center gap-2.5 mb-8">
          <img
            src="/chronosflow-logo.jpg"
            alt="ChronosFlow"
            className="h-8 w-8 rounded-[8px] object-cover shrink-0 border border-[var(--cf-border-default)]"
          />
          <span className="text-[16px] font-heading font-semibold tracking-tight text-foreground">
            ChronosFlow
          </span>
        </div>

        <div className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-6">
          <div className="mb-6">
            <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{title}</h1>
            {subtitle && <p className="text-[13px] text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          {children}
        </div>

        {footer && (
          <p className="text-center text-[13px] text-muted-foreground mt-5">{footer}</p>
        )}
      </div>
    </div>
  );
}
