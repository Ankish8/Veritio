import type { useStudyMetaStore } from '@/stores/study-meta-store'

type MetaState = Pick<ReturnType<typeof useStudyMetaStore.getState>, 'studyId' | '_snapshot'>

/** What the link to a study ends with. An address that is still being typed can turn out to be taken. */
export function savedCode({ studyId, _snapshot }: MetaState, study: { id: string; url_slug: string | null; share_code: string | null }): string {
  // The store holds one study at a time, which can still be the last one
  const address = studyId === study.id && _snapshot ? _snapshot.meta.urlSlug : study.url_slug
  return address || study.share_code || ''
}
