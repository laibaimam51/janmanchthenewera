import { formatDistanceToNow } from "date-fns";
import { Heart } from "lucide-react";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useState } from "react";
import { toast } from "sonner";

export type TimelinePost = {
  id: string;
  chapter_id: string;
  author_id: string | null;
  post_type: string;
  content: string;
  media_url: string | null;
  ministry_type: MinistryType | null;
  likes_count: number;
  created_at: string;
  author?: { name: string; avatar_url: string | null } | null;
};

const POST_TYPE_TAGS: Record<string, string> = {
  issue_update: "Issue",
  fund_milestone: "Funds",
  badge_earned: "Badge",
  student_report: "Report",
  ministry_update: "Ministry",
  announcement: "Announcement",
};

export function TimelinePostCard({ post }: { post: TimelinePost }) {
  const { user } = useSession();
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(post.likes_count);
  const dot = post.ministry_type ? MINISTRY_COLORS[post.ministry_type] : "#185FA5";

  async function toggleLike() {
    if (!user) return toast.error("Sign in to like posts");
    if (liked) {
      setLiked(false);
      setCount((c) => c - 1);
      await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", user.id);
    } else {
      setLiked(true);
      setCount((c) => c + 1);
      const { error } = await supabase.from("post_likes").insert({ post_id: post.id, user_id: user.id });
      if (error) { setLiked(false); setCount((c) => c - 1); }
    }
  }

  return (
    <article className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div
          className="grid h-10 w-10 flex-none place-items-center rounded-full text-sm font-semibold text-white"
          style={{ background: dot }}
        >
          {(post.author?.name?.[0] ?? "J").toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-foreground">{post.author?.name ?? "janmanch"}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
            </span>
          </div>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">{post.content}</p>
          {post.media_url && (
            <img src={post.media_url} alt="" className="mt-2 rounded-lg border border-border" />
          )}
          <div className="mt-2 flex items-center gap-2">
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
              style={{ background: dot }}
            >
              {post.ministry_type ? MINISTRY_LABELS[post.ministry_type] : POST_TYPE_TAGS[post.post_type]}
            </span>
            <button
              onClick={toggleLike}
              className={cn(
                "ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive",
                liked && "text-destructive",
              )}
            >
              <Heart className={cn("h-4 w-4", liked && "fill-current")} />
              {count}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
