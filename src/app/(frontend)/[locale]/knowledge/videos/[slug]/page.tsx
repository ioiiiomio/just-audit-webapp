import { cache } from 'react'
import { getPayload } from 'payload'
import { getTranslations } from 'next-intl/server'
import configPromise from '@payload-config'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { Calendar, Clock, Folder, Radio, Youtube, Instagram, ExternalLink, ArrowRight } from 'lucide-react'
import { ExpertCard } from '@/components/education/expert-card'
import { NewsletterCTA } from '@/components/education/newsletter-cta'
import { InstagramEmbed } from '@/components/education/instagram-embed'
import { loadTopicVideos, topicVideosMetadata, TopicVideosView } from '@/components/education/topic-videos-page'
import { formatClock, formatDate, getYoutubeId, detectVideoProvider } from '@/lib/education/format'
import type { EducationMaterial } from '@/lib/education/types'

type Props = {
  params: Promise<{ locale: Locale; slug: string }>
  searchParams: Promise<Record<string, string | undefined>>
}

// Shared between generateMetadata and the page render — one DB hit per request.
const loadVideo = cache(async (locale: Locale, slug: string) => {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'education-materials',
    locale,
    where: { and: [{ slug: { equals: slug } }, { contentType: { equals: 'video' } }] },
    limit: 1,
    depth: 2,
  })
  return result.docs[0] as EducationMaterial | undefined
})

// /knowledge/videos/[slug] serves two things:
//   1. a topic slug (or "other") → list of all videos in that topic
//   2. anything else             → single video detail page
// Topics are checked first, so a topic and a video must never share a slug.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params

  const topicData = await loadTopicVideos(locale, slug)
  if (topicData) return topicVideosMetadata(locale, slug, topicData)

  const material = await loadVideo(locale, slug)
  if (!material) return {}

  const url = `https://justaudit.kz/${locale}/knowledge/videos/${slug}`
  return {
    title: `${material.title} | Just Audit`,
    description: material.excerpt ?? undefined,
    alternates: {
      canonical: url,
      languages: {
        'ru-KZ': `https://justaudit.kz/ru/knowledge/videos/${slug}`,
        'kk-KZ': `https://justaudit.kz/kz/knowledge/videos/${slug}`,
        'en-US': `https://justaudit.kz/en/knowledge/videos/${slug}`,
      },
    },
    openGraph: {
      type: 'video.other',
      url,
      siteName: 'Just Audit',
      images: material.thumbnail?.url ? [{ url: material.thumbnail.url }] : undefined,
    },
  }
}

export default async function Page({ params, searchParams }: Props) {
  const { locale, slug } = await params

  const topicData = await loadTopicVideos(locale, slug)
  if (topicData) {
    return <TopicVideosView locale={locale} slug={slug} data={topicData} searchParams={await searchParams} />
  }

  return <VideoDetailPage locale={locale} slug={slug} />
}

async function VideoDetailPage({ locale, slug }: { locale: Locale; slug: string }) {
  const t = await getTranslations({ locale, namespace: 'knowledge' })
  const payload = await getPayload({ config: configPromise })

  const material = await loadVideo(locale, slug)
  if (!material) notFound()

  const relatedResult = await payload.find({
    collection: 'education-materials',
    locale: locale,
    where: {
      and: [{ contentType: { equals: 'video' } }, { id: { not_equals: material.id } }],
    },
    sort: '-publishedDate',
    limit: 5,
    depth: 1,
  })

  const provider = detectVideoProvider(material.videoUrl)
  const youtubeId = getYoutubeId(material.videoUrl)

  const watchButtonConfig = {
    youtube: { label: t('videoDetail.watchOnYoutube'), icon: Youtube },
    'youtube-shorts': { label: t('videoDetail.watchOnYoutube'), icon: Youtube },
    instagram: { label: t('videoDetail.watchOnInstagram'), icon: Instagram },
    unknown: { label: t('videoDetail.watchOnYoutube'), icon: ExternalLink },
  } as const

  const WatchIcon = watchButtonConfig[provider].icon

  return (
      <div className="bg-[#F7F5F2]">
        <div className="mx-auto max-w-6xl px-6 pt-8 lg:px-16">
          <nav className="flex flex-wrap items-center gap-2 text-sm text-[#1A1A1A]/50">
            <Link href="/">{t('home')}</Link>
            <span>/</span>
            <Link href="/knowledge">{t('breadcrumb')}</Link>
            <span>/</span>
            <Link href="/knowledge/videos">{t('videosTitle')}</Link>
            <span>/</span>
            <span className="text-[#1A1A1A]">{material.title}</span>
          </nav>
        </div>

        <section className="mx-auto max-w-6xl px-6 pb-14 pt-6 lg:px-16">
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <div className="self-start overflow-hidden rounded-2xl bg-black">
              {provider === 'youtube' && youtubeId ? (
                  <div className="aspect-video">
                    <iframe
                        className="h-full w-full"
                        src={`https://www.youtube.com/embed/${youtubeId}`}
                        title={material.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    />
                  </div>
              ) : provider === 'youtube-shorts' && youtubeId ? (
                  <div className="mx-auto aspect-[9/16] max-w-[360px]">
                    <iframe
                        className="h-full w-full"
                        src={`https://www.youtube.com/embed/${youtubeId}`}
                        title={material.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    />
                  </div>
              ) : provider === 'instagram' && material.videoUrl ? (
                  <div className="bg-white py-6">
                    <InstagramEmbed url={material.videoUrl} />
                  </div>
              ) : (
                  <div className="flex aspect-video items-center justify-center text-white/40">
                    {t('videoDetail.videoUnavailable')}
                  </div>
              )}
            </div>

            <div>
            <span className="mb-4 inline-block rounded-full bg-white px-3 py-1 text-xs text-[#1A1A1A]/60">
              {t('videosTitle')}
            </span>
              <h1 className="font-serif text-3xl leading-tight text-[#1A1A1A]">{material.title}</h1>
              {material.excerpt ? (
                  <p className="mt-4 text-sm leading-relaxed text-[#1A1A1A]/60">{material.excerpt}</p>
              ) : null}

              <ul className="mt-6 space-y-3 text-sm text-[#1A1A1A]/70">
                {material.publishedDate ? (
                    <li className="flex items-center gap-2.5">
                      <Calendar className="h-4 w-4 text-[#155335]" strokeWidth={1.75} />
                      {t('videoDetail.publishedLabel')}: {formatDate(material.publishedDate, locale)}
                    </li>
                ) : null}
                {material.durationSeconds ? (
                    <li className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 text-[#155335]" strokeWidth={1.75} />
                      {t('videoDetail.durationLabel')}: {formatClock(material.durationSeconds)}
                    </li>
                ) : null}
                {material.category ? (
                    <li className="flex items-center gap-2.5">
                      <Folder className="h-4 w-4 text-[#155335]" strokeWidth={1.75} />
                      {t('videoDetail.categoryLabel')}: {material.category.name}
                    </li>
                ) : null}
                <li className="flex items-center gap-2.5">
                  <Radio className="h-4 w-4 text-[#155335]" strokeWidth={1.75} />
                  {t('videoDetail.sourceLabel')}: JUST Audit
                </li>
              </ul>

              {material.videoUrl ? (
                  <a
                      href={material.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-8 flex items-center justify-center gap-2 rounded-lg bg-[#155335] px-6 py-3.5 text-sm font-medium text-white hover:opacity-90"
                  >
                    <WatchIcon className="h-4 w-4" />
                    {watchButtonConfig[provider].label}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl gap-10 px-6 pb-16 lg:flex lg:px-16">
          <div className="flex-1 space-y-8">
            {material.expert ? <ExpertCard expert={material.expert} /> : null}

            {material.excerpt ? (
                <div className="rounded-2xl border border-[#EDE9E3] bg-white p-6">
                  <h2 className="mb-4 font-serif text-xl text-[#1A1A1A]">{t('videoDetail.aboutVideoTitle')}</h2>
                  <p className="text-sm leading-relaxed text-[#1A1A1A]/70">{material.excerpt}</p>
                </div>
            ) : null}

            {material.tags?.length ? (
                <div className="rounded-2xl border border-[#EDE9E3] bg-white p-6">
                  <h2 className="mb-4 font-serif text-xl text-[#1A1A1A]">{t('videoDetail.tagsTitle')}</h2>
                  <div className="flex flex-wrap gap-2">
                    {material.tags.map((tag) => (
                        <span
                            key={tag.id ?? tag.label}
                            className="rounded-full border border-[#EDE9E3] px-3 py-1 text-sm text-[#1A1A1A]/70"
                        >
                    {tag.label}
                  </span>
                    ))}
                  </div>
                </div>
            ) : null}
          </div>

          <aside className="mt-8 w-full shrink-0 lg:mt-0 lg:w-80">
            <div className="rounded-2xl border border-[#EDE9E3] bg-white p-6">
              <h2 className="mb-4 font-serif text-lg text-[#1A1A1A]">{t('videoDetail.otherVideosTitle')}</h2>
              <div className="space-y-4">
                {(relatedResult.docs as EducationMaterial[]).map((related) => (
                    <Link
                        key={related.id}
                        href={`/knowledge/videos/${related.slug}`}
                        className="flex gap-3"
                    >
                      <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#EDE9E3]">
                        {related.thumbnail?.url ? (
                            <Image src={related.thumbnail.url} alt={related.title} fill className="object-cover" />
                        ) : null}
                        {related.durationSeconds ? (
                            <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[10px] text-white">
                        {formatClock(related.durationSeconds)}
                      </span>
                        ) : null}
                      </div>
                      <p className="text-sm leading-snug text-[#1A1A1A]">{related.title}</p>
                    </Link>
                ))}
              </div>

              <Link
                  href="/knowledge/videos"
                  className="mt-6 flex items-center justify-center gap-2 rounded-lg border border-[#EDE9E3] py-3 text-sm text-[#1A1A1A] hover:border-[#155335]/30"
              >
                {t('videoDetail.allVideosCta')} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        </section>

        {/*<section className="mx-auto max-w-6xl px-6 pb-20 lg:px-16">*/}
        {/*  <NewsletterCTA />*/}
        {/*</section>*/}
      </div>
  )
}