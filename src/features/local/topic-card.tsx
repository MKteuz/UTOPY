import Link from "next/link";
import { Tag } from "@/components/ui/tag";
import { formatDate } from "@/lib/formatting";
import { CLASSIFICATION_LABEL, CLASSIFICATION_TONE, themeLabel, type Classification } from "@/domain/themes";
import type { LocalTopicRow } from "@/server/repositories/engagement";

export function TopicCard({ t }: { t: LocalTopicRow }) {
  const c = t.classification as Classification;
  const source = t.local_topic_sources[0];
  return (
    <Link className="topic-card" href={`/acontecendo/${t.slug}`}>
      <span className="row" style={{ gap: 6 }}>
        <Tag tone={CLASSIFICATION_TONE[c]}>{CLASSIFICATION_LABEL[c]}</Tag>
        <Tag plain>{themeLabel(t.category)}</Tag>
      </span>
      <h3>{t.title}</h3>
      <p>{t.summary}</p>
      <span className="topic-foot">
        <span>{formatDate(t.published_on)}{source ? ` · ${source.publisher}` : ""}</span>
        <span>{t.local_topic_sources.length} {t.local_topic_sources.length === 1 ? "fonte" : "fontes"}</span>
      </span>
    </Link>
  );
}

export function TopicGrid({ topics }: { topics: LocalTopicRow[] }) {
  return (
    <ul className="topic-grid">
      {topics.map((t) => <li key={t.id}><TopicCard t={t} /></li>)}
    </ul>
  );
}
