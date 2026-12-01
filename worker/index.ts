/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // env.ASSETS / env.IMAGES only exist in the Cloudflare runtime; in local
    // dev they are undefined, so fall back to serving the image directly.
    if (url.pathname === "/_vinext/image") {
      if (!env?.ASSETS || !env?.IMAGES) {
        const src = url.searchParams.get("url") || "";
        if (!src) {
          return new Response("Missing image URL", { status: 400 });
        }

        // Local preview has no image binding. Redirecting lets the browser load
        // the source from the correct public origin without an internal Worker
        // HTTPS request back to Vite (which causes WRONG_VERSION_NUMBER).
        let imageUrl: URL;
        try {
          imageUrl = new URL(src, url);
        } catch {
          return new Response("Invalid image URL", { status: 400 });
        }
        if (imageUrl.origin !== url.origin || imageUrl.username || imageUrl.password || imageUrl.pathname === url.pathname) {
          return new Response("Invalid image URL", { status: 400 });
        }
        return Response.redirect(imageUrl.href, 307);
      }
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }


    return handler.fetch(request, env, ctx);
  },
};

export default worker;
