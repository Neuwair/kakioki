"use client";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import React from "react";

export const ChatWelcome: React.FC = () => (
  <div className="global-font flex flex-col gap-4 lg:flex-row">
    <div className="glass flex-1">
      <div className="flex flex-col items-start justify-between gap-4">
        <div className="text-xs sm:text-sm lg:text-lg">Neuwair</div>

        <div className="font-style: text-xs italic sm:text-sm lg:text-lg">
          Illustrator & Backend developer
        </div>

        <div className="flex flex-row items-center justify-center gap-4 text-xs sm:text-sm lg:text-lg">
          {KAKIOKI_CONFIG.socialLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={link.ariaLabel}
              className="glow-hover text-yellow-400 hover:underline"
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </div>

    <div className="glass flex flex-4 flex-col gap-4">
      <div className="max-w-4xl wrap-break-word">
        The main focus of this project is to display my skills in application
        security, backend development, encryption and applied cryptography using
        Libsodium., not to develop a commercial application. To properly test
        the messaging system, you will need to create a second account in a
        separate window or have another create their own so you can add each
        other and exchange messages.
      </div>

      <div className="font-sub-title max-w-4xl wrap-break-word">
        Type the word &quot;Sys&quot; in the searchbar to find default system
        users, but they are not going to reply back.
      </div>
    </div>
  </div>
);
