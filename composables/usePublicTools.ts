import { categories as localCategories, findTool, tools as localTools, type ToolInfo } from '~/data/tools'

interface ApiTool {
  name: string
  slug: string
  description: string
  keywords: string[] | null
  icon: string | null
  is_featured: boolean
  meta_title: string | null
  meta_description: string | null
  canonical_url: string | null
  category?: { name: string } | null
}

interface ApiCategory {
  name: string
}

const mergeTool = (entry: ApiTool): ToolInfo => {
  const local = findTool(entry.slug)
  return {
    slug: entry.slug,
    name: entry.name,
    shortName: local?.shortName ?? entry.name,
    category: entry.category?.name ?? local?.category ?? 'Developer Tools',
    icon: entry.icon ?? local?.icon ?? '⌘',
    description: entry.description,
    keywords: entry.keywords ?? local?.keywords ?? [],
    intro: local?.intro ?? entry.description,
    example: local?.example ?? 'Paste your input above to get started.',
    faqs: local?.faqs ?? [],
    related: local?.related ?? [],
    isFeatured: entry.is_featured,
    metaTitle: entry.meta_title,
    metaDescription: entry.meta_description,
    canonicalUrl: entry.canonical_url
  }
}

export function usePublicTools() {
  const config = useRuntimeConfig()
  const publicTools = useState<ToolInfo[]>('public-tool-catalog', () => localTools)
  const publicCategories = useState<string[]>('public-tool-categories', () => localCategories)
  const loaded = useState<boolean>('public-tool-catalog-loaded', () => false)

  onMounted(async () => {
    if (loaded.value) return
    try {
      const requestOptions = {
        baseURL: String(config.public.apiBase),
        headers: { Accept: 'application/json' }
      }
      const [response, categoryResponse] = await Promise.all([
        $fetch<{ data: ApiTool[] }>('/tools', requestOptions),
        $fetch<{ data: ApiCategory[] }>('/categories', requestOptions)
      ])
      if (!Array.isArray(response.data) || !Array.isArray(categoryResponse.data)) {
        throw new Error('The public API returned an invalid tools or categories response.')
      }
      publicTools.value = response.data.map(mergeTool)
      const categoryNames = categoryResponse.data.map(category => category.name)
      publicCategories.value = ['All tools', ...categoryNames]
      loaded.value = true
    } catch (error) {
      console.warn('Public tool metadata could not be refreshed from the API; showing the built-in catalog.', error)
    }
  })

  return { publicTools, publicCategories, loaded }
}
