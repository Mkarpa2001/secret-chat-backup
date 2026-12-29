"use client";

import React, { useState } from "react";
import ChessFront from "@/components/ChessFront";
import SecretLoginModal from "@/components/SecretLoginModal";

export default function HomePage() {
  const [loginOpen, setLoginOpen] = useState(false);

  return (
    <>
      <ChessFront onUnlockLogin={() => setLoginOpen(true)} />
      <SecretLoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
