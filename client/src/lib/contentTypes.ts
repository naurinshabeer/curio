import {
  BookOpen,
  ChefHat,
  Globe,
  Image,
  MessagesSquare,
  PlayCircle,
  Shapes,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { ContentType } from "@/types";

export const contentTypeMeta: Record<ContentType, { label: string; icon: LucideIcon }> = {
  article: { label: "Article", icon: BookOpen },
  video: { label: "Video", icon: PlayCircle },
  recipe: { label: "Recipe", icon: ChefHat },
  discussion: { label: "Discussion", icon: MessagesSquare },
  website: { label: "Website", icon: Globe },
  image: { label: "Image", icon: Image },
  tool: { label: "Tool", icon: Wrench },
  other: { label: "Other", icon: Shapes },
};
