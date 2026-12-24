import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Plugin } from 'vite'
import type { Classic, ClassicChapter } from '../src/pages/classics'

export function staticPages(): Plugin {
  let render: Render
  return {
    name: 'static-pages',
    apply: 'build',
    async buildStart() {
      if (this.environment.name !== 'client' || render) return
      render = await loadRender()
    },
    transformIndexHtml: (html) => html.replace('<div id="root"></div>', () => `<div id="root">${render.welcomeMarkup()}</div>`),
    generateBundle() {
      const books = readBooks()
      const styles = this.emitFile({ type: 'asset', name: 'pages.css', source: read('src/app/fonts.css') + read('src/pages/pages.css') })
      const stylesheet = `/${this.getFileName(styles)}`
      const page = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source })
      page('books/index.html', render.classicsPage(books, stylesheet))
      for (const book of books) page(`books/${book.slug}/index.html`, render.bookPage(book, readChapters(book), stylesheet))
      page('sitemap.xml', render.sitemap(books))
    },
  }
}

type Render = typeof import('../src/pages/render')

async function loadRender(): Promise<Render> {
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  try {
    return (await server.ssrLoadModule('/src/pages/render.tsx')) as Render
  } finally {
    await server.close()
  }
}

function readBooks(): Classic[] {
  return (JSON.parse(read('classics/books.json')) as Classic[]).filter((book) => existsSync(`classics/${book.slug}.json`))
}

function readChapters(book: Classic): ClassicChapter[] {
  return JSON.parse(read(`classics/${book.slug}.json`)) as ClassicChapter[]
}

function read(path: string): string {
  return readFileSync(path, 'utf8')
}
