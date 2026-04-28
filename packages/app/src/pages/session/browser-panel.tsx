import { createSignal, createEffect, createMemo, onCleanup, Show } from "solid-js"
import { createMediaQuery } from "@solid-primitives/media"
import { createResizeObserver } from "@solid-primitives/resize-observer"
import { IconButton } from "@opencode-ai/ui/icon-button"
import { ResizeHandle } from "@opencode-ai/ui/resize-handle"
import { useLanguage } from "@/context/language"
import { usePlatform } from "@/context/platform"
import { type Sizing } from "@/pages/session/helpers"

declare global {
  interface Window {
    __TAURI__?: unknown
  }
}

export function BrowserPanel(props: {
  open: () => boolean
  url: () => string
  setUrl: (url: string) => void
  width: () => number
  onResize: (width: number) => void
  size: Sizing
  browserSnap: boolean
  browserWithReview: boolean
}) {
  const language = useLanguage()
  const platform = usePlatform()
  const isDesktop = createMediaQuery("(min-width: 768px)")
  const isElectron = () => platform.platform === "desktop" && !window.__TAURI__
  const isTauri = () => platform.platform === "desktop" && !!window.__TAURI__

  const [inputValue, setInputValue] = createSignal("")
  const [navIndex, setNavIndex] = createSignal(-1)
  const [navStack, setNavStack] = createSignal<string[]>([])

  let webviewRef: HTMLElement | undefined
  let contentRef: HTMLDivElement | undefined

  createEffect(() => {
    const value = props.url()
    if (value && inputValue() !== value) setInputValue(value)
  })

  const navigateTo = (raw: string) => {
    if (!raw) return
    const target = raw.includes("://") ? raw : `https://${raw}`
    setInputValue(target)
    props.setUrl(target)

    const i = navIndex()
    const stack = navStack().slice(0, i + 1)
    setNavStack([...stack, target])
    setNavIndex(stack.length)

    if (isElectron() && webviewRef) {
      const wv = webviewRef as any
      if (wv.loadURL) wv.loadURL(target)
    }
  }

  const handleAddressKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") navigateTo(inputValue())
  }

  const canGoBack = createMemo(() => navIndex() > 0)
  const canGoForward = createMemo(() => navIndex() < navStack().length - 1)

  const goBack = () => {
    if (!canGoBack()) return
    const next = navIndex() - 1
    setNavIndex(next)
    const url = navStack()[next]
    setInputValue(url)
    props.setUrl(url)

    if (isElectron() && webviewRef) {
      const wv = webviewRef as any
      if (wv.goBack) wv.goBack()
    }
  }

  const goForward = () => {
    if (!canGoForward()) return
    const next = navIndex() + 1
    setNavIndex(next)
    const url = navStack()[next]
    setInputValue(url)
    props.setUrl(url)

    if (isElectron() && webviewRef) {
      const wv = webviewRef as any
      if (wv.goForward) wv.goForward()
    }
  }

  const reload = () => {
    if (isElectron() && webviewRef) {
      const wv = webviewRef as any
      if (wv.reload) wv.reload()
    }
  }

  const paneWidth = createMemo(() => {
    if (!props.open()) return "0px"
    return `${props.width()}px`
  })

  return (
    <Show when={isDesktop()}>
      <aside
        id="browser-panel"
        aria-label={language.t("browser.title")}
        aria-hidden={!props.open()}
        inert={!props.open()}
        class="relative min-w-0 h-full flex shrink-0 overflow-hidden bg-background-base"
        classList={{
          "pointer-events-none": !props.open(),
          "transition-[width] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] motion-reduce:transition-none":
            !props.size.active() && !props.browserSnap,
        }}
        style={{ width: paneWidth() }}
      >
        <div class="size-full flex border-l border-border-weaker-base">
          <div class="flex flex-col size-full bg-background-base">
            <div class="flex items-center gap-1 shrink-0 p-2 border-b border-border-weaker-base">
              <IconButton
                icon="arrow-left"
                variant="ghost"
                class="h-6 w-6"
                disabled={!canGoBack()}
                onClick={goBack}
                aria-label={language.t("browser.nav.back")}
              />
              <IconButton
                icon="arrow-right"
                variant="ghost"
                class="h-6 w-6"
                disabled={!canGoForward()}
                onClick={goForward}
                aria-label={language.t("browser.nav.forward")}
              />
              <IconButton
                icon="reset"
                variant="ghost"
                class="h-6 w-6"
                onClick={reload}
                aria-label={language.t("browser.nav.refresh")}
              />
              <input
                type="text"
                class="flex-1 min-w-0 text-13-regular bg-background-stronger border border-border-weaker-base rounded px-2 py-1 text-text-base placeholder:text-text-weak"
                placeholder={language.t("browser.addressPlaceholder")}
                value={inputValue()}
                onInput={(e) => setInputValue(e.currentTarget.value)}
                onKeyDown={handleAddressKeyDown}
              />
            </div>

            <div class="flex-1 min-h-0 relative" ref={contentRef}>
              <Show when={!props.url()}>
                <div class="absolute inset-0 flex items-center justify-center">
                  <span class="text-14-regular text-text-weak">{language.t("browser.blankPage")}</span>
                </div>
              </Show>

              <Show when={isElectron() && props.url()}>
                <webview
                  ref={webviewRef}
                  src={props.url()}
                  class="size-full"
                  style={{ width: "100%", height: "100%" }}
                />
              </Show>

              <Show when={isTauri() && props.url()}>
                <div class="size-full bg-background-base" />
              </Show>
            </div>
          </div>
        </div>

        <Show when={props.open() && props.browserWithReview}>
          <div onPointerDown={() => props.size.start()}>
            <ResizeHandle
              direction="horizontal"
              size={props.width()}
              min={300}
              max={typeof window === "undefined" ? 800 : window.innerWidth * 0.4}
              onResize={(width) => {
                props.size.touch()
                props.onResize(width)
              }}
            />
          </div>
        </Show>
      </aside>
    </Show>
  )
}
