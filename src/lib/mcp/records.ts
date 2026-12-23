export interface IdeaRow {
  id: string;
  column_id: string;
  content_pillar_id: string | null;
  title: string;
  caption: string;
  platforms: string[] | null;
  media_url: string | null;
  position: number;
  created_at: string;
}

export interface ColumnRow {
  id: string;
  title: string;
  position: number;
}

export interface ContentPillarRow {
  id: string;
  name: string;
  color: string;
  position: number;
}

export interface PostRow {
  id: string;
  card_id: string | null;
  content_pillar_id: string | null;
  caption: string;
  platforms: string[];
  status: string;
  scheduled_at: string | null;
  published_at: string | null;
  media_url: string | null;
  created_at: string;
}

export const toIdeaJson = (idea: IdeaRow) => ({
  id: idea.id,
  column_id: idea.column_id,
  content_pillar_id: idea.content_pillar_id,
  title: idea.title,
  caption: idea.caption,
  platforms: idea.platforms ?? [],
  media_url: idea.media_url,
  position: idea.position,
  created_at: idea.created_at,
});

export const toColumnJson = (column: ColumnRow) => ({
  id: column.id,
  title: column.title,
  position: column.position,
});

export const toContentPillarJson = (pillar: ContentPillarRow) => ({
  id: pillar.id,
  name: pillar.name,
  color: pillar.color,
  position: pillar.position,
});

export const toPostJson = (post: PostRow) => ({
  id: post.id,
  card_id: post.card_id,
  content_pillar_id: post.content_pillar_id,
  caption: post.caption,
  platforms: post.platforms,
  status: post.status,
  scheduled_at: post.scheduled_at,
  published_at: post.published_at,
  media_url: post.media_url,
  created_at: post.created_at,
});

export const ideaFields = "id, column_id, content_pillar_id, title, caption, platforms, media_url, position, created_at";
export const postFields = "id, card_id, content_pillar_id, caption, platforms, status, scheduled_at, published_at, media_url, created_at";
