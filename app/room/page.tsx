import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ChatRoom, {
  type MessageRow,
  type ProfileRow,
} from "@/components/ChatRoom";

export const dynamic = "force-dynamic";

export default async function RoomPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const [{ data: profiles, error: profilesError }, { data: messages }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, email")
        .order("username", { ascending: true }),
      supabase
        .from("messages")
        .select("id, folder_id, sender_id, recipient_id, content, created_at")
        .order("created_at", { ascending: true })
        .limit(300),
    ]);

  if (profilesError) {
    console.error("Failed to load profiles:", profilesError.message);
  }

  const profileList = (profiles as ProfileRow[] | null) ?? [];
  const myProfile = profileList.find((p) => p.id === user.id);

  return (
    <ChatRoom
      currentUserId={user.id}
      currentUsername={myProfile?.username ?? user.email ?? "Member"}
      profiles={profileList}
      initialMessages={(messages as MessageRow[]) ?? []}
    />
  );
}
