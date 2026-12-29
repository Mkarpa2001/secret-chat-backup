"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Send,
  HardDriveUpload,
  LogOut,
  Users,
  ArrowLeft,
  Hash,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import MobileImageBackupModal from "@/components/MobileImageBackupModal";

export interface ProfileRow {
  id: string;
  username: string;
  email: string | null;
}

export interface MessageRow {
  id: string;
  folder_id: string | null;
  sender_id: string;
  recipient_id: string | null;
  content: string;
  created_at: string;
}

interface ChatRoomProps {
  currentUserId: string;
  currentUsername: string;
  profiles: ProfileRow[];
  initialMessages: MessageRow[];
}

export default function ChatRoom({
  currentUserId,
  currentUsername,
  profiles,
  initialMessages,
}: ChatRoomProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<MessageRow[]>(initialMessages);
  const [activePeerId, setActivePeerId] = useState<string | null>(null); // null = Group Chat
  const [showPeopleOnMobile, setShowPeopleOnMobile] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const otherProfiles = useMemo(
    () => profiles.filter((p) => p.id !== currentUserId),
    [profiles, currentUserId],
  );

  const profileMap = useMemo(() => {
    const map = new Map<string, string>();
    profiles.forEach((p) => map.set(p.id, p.username));
    return map;
  }, [profiles]);

  const activePeer = useMemo(
    () => otherProfiles.find((p) => p.id === activePeerId) ?? null,
    [otherProfiles, activePeerId],
  );

  const visibleMessages = useMemo(() => {
    if (!activePeerId) {
      return messages.filter((m) => m.recipient_id === null);
    }
    return messages.filter(
      (m) =>
        (m.sender_id === currentUserId && m.recipient_id === activePeerId) ||
        (m.sender_id === activePeerId && m.recipient_id === currentUserId),
    );
  }, [messages, activePeerId, currentUserId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleMessages.length, activePeerId]);

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("room-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const incoming = payload.new as MessageRow;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data: inserted, error: insertError } = await supabase
        .from("messages")
        .insert({
          sender_id: currentUserId,
          recipient_id: activePeerId,
          content: text,
        })
        .select("id, folder_id, sender_id, recipient_id, content, created_at")
        .single();

      if (insertError) {
        setError(insertError.message);
      } else if (inserted) {
        setMessages((prev) =>
          prev.some((m) => m.id === inserted.id)
            ? prev
            : [...prev, inserted as MessageRow],
        );
        setDraft("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  function openConversation(peerId: string | null) {
    setActivePeerId(peerId);
    setShowPeopleOnMobile(false);
  }

  return (
    <div className="min-h-screen h-[100dvh] flex bg-neutral-950 text-neutral-100">
      {/* Left Sidebar: People / Accounts List */}
      <aside
        className={`${
          showPeopleOnMobile ? "flex" : "hidden"
        } md:flex w-full md:w-72 flex-col border-r border-neutral-800 bg-neutral-900 shrink-0`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-sm font-semibold truncate">People</h1>
              <p className="text-[11px] text-neutral-400 truncate">
                @{currentUsername}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500"
              aria-label="Backup images"
              title="Backup images"
            >
              <HardDriveUpload className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <button
            type="button"
            onClick={() => openConversation(null)}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm ${
              activePeerId === null
                ? "bg-emerald-600/20 text-emerald-300 border border-emerald-600/40"
                : "hover:bg-neutral-800 text-neutral-200"
            }`}
          >
            <Hash className="w-4 h-4 shrink-0" />
            <span className="truncate font-medium">Group Room</span>
          </button>

          <p className="px-3 pt-3 pb-1 text-[10px] uppercase tracking-wider text-neutral-500">
            Members ({otherProfiles.length})
          </p>

          {otherProfiles.length === 0 ? (
            <p className="px-3 py-2 text-xs text-neutral-500">
              No other accounts registered yet.
            </p>
          ) : (
            otherProfiles.map((person) => {
              const active = activePeerId === person.id;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => openConversation(person.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm ${
                    active
                      ? "bg-emerald-600/20 text-emerald-300 border border-emerald-600/40"
                      : "hover:bg-neutral-800 text-neutral-200"
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-emerald-700/60 flex items-center justify-center text-xs font-semibold uppercase shrink-0">
                    {person.username.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">@{person.username}</p>
                    <p className="text-[11px] text-neutral-400 truncate">
                      Direct chat
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Pane: Active Chat */}
      <section
        className={`${
          showPeopleOnMobile ? "hidden" : "flex"
        } md:flex flex-1 flex-col min-w-0`}
      >
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-neutral-800 bg-neutral-900">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowPeopleOnMobile(true)}
              className="md:hidden p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700"
              aria-label="Back to people list"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold truncate">
                {activePeer ? `@${activePeer.username}` : "Group Room"}
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                {activePeer ? "Private 1-on-1 chat" : "Visible to all members"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBackupOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium shrink-0"
          >
            <HardDriveUpload className="w-4 h-4" />
            Backup
          </button>
        </header>

        {/* Messages */}
        <main className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {visibleMessages.length === 0 ? (
            <p className="text-center text-xs text-neutral-500 mt-8">
              {activePeer
                ? `Say hi to @${activePeer.username}.`
                : "No group messages yet. Start the conversation below."}
            </p>
          ) : (
            visibleMessages.map((msg) => {
              const isMine = msg.sender_id === currentUserId;
              const senderName = profileMap.get(msg.sender_id) ?? "member";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm break-words ${
                      isMine
                        ? "bg-emerald-600 text-white rounded-br-sm"
                        : "bg-neutral-800 text-neutral-100 rounded-bl-sm"
                    }`}
                  >
                    {!isMine && !activePeer && (
                      <span className="block text-[10px] font-semibold text-emerald-300 mb-0.5">
                        @{senderName}
                      </span>
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    <span
                      className={`block text-[10px] mt-1 ${
                        isMine ? "text-emerald-100/80" : "text-neutral-400"
                      }`}
                    >
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </main>

        {error && (
          <div className="px-4 py-1.5 text-xs text-red-400 bg-red-950/50 border-t border-red-900/60">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 px-3 py-3 border-t border-neutral-800 bg-neutral-900"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              activePeer
                ? `Message @${activePeer.username}...`
                : "Message group room..."
            }
            className="flex-1 rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>

      <MobileImageBackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
      />
    </div>
  );
}
