declare namespace Cloudflare {
  interface Env {
    Game: DurableObjectNamespace<import("./game-server").Game>;
    BUILD_ID: string;
    /** The client's static assets; the explainer's media is served through it with byte ranges. */
    ASSETS: Fetcher;
  }
}
