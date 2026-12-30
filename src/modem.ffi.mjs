import { Result$Ok, Result$Error } from "./gleam.mjs";
import { Option$Some, Option$None, Option$isSome, Option$Some$0 } from "../gleam_stdlib/gleam/option.mjs";
import { Uri$Uri, Uri$Uri$fragment, to_string } from "../gleam_stdlib/gleam/uri.mjs";

// CONSTANTS -------------------------------------------------------------------

const defaults = {
  handle_external_links: false,
  handle_internal_links: true,
};

const initial_location = globalThis?.window?.location?.href;

// EXPORTS ---------------------------------------------------------------------

export const do_initial_uri = () => {
  if (!initial_location) {
    return Result$Error(undefined);
  } else {
    return Result$Ok(uri_from_url(new URL(initial_location)));
  }
};

export const do_init = (dispatch, options = defaults) => {
  document.addEventListener("click", (event) => {
    const a = find_anchor(event.target, event);

    if (!a) return;
    if (!URL.canParse(a.href)) return;

    const url = new URL(a.href, window.location.href);
    const uri = uri_from_url(url);
    const is_external = url.host !== window.location.host || a.target === "_blank";

    if (!options.handle_external_links && is_external) return;
    if (!options.handle_internal_links && !is_external) return;
    if (a.hasAttribute("download")) return;

    event.preventDefault();

    if (!is_external) {
      window.history.pushState({}, "", a.href);
      window.requestAnimationFrame(() => {
        // The browser automatically attempts to scroll to an element with a matching
        // id if a hash is present in the URL. Because we need to `preventDefault`
        // the event to prevent navigation, we also need to manually scroll to the
        // element if a
        if (url.hash) {
          document.getElementById(url.hash.slice(1))?.scrollIntoView();
        } else {
          // If no hash is present, scroll to the top of the page
          window.scrollTo(0, 0);
        }
      });
    }

    return dispatch(uri);
  });

  window.addEventListener("popstate", (e) => {
    e.preventDefault();

    const url = new URL(window.location.href);
    const uri = uri_from_url(url);

    window.requestAnimationFrame(() => {
      if (url.hash) {
        document.getElementById(url.hash.slice(1))?.scrollIntoView();
      } else {
        // If no hash is present, scroll to the top of the page
        window.scrollTo(0, 0);
      }
    });

    dispatch(uri);
  });

  window.addEventListener("modem-push", ({ detail }) => {
    dispatch(detail);
  });

  window.addEventListener("modem-replace", ({ detail }) => {
    dispatch(detail);
  });
};

export const do_push = (uri) => {
  window.history.pushState({}, "", to_string(uri));
  window.requestAnimationFrame(() => {
    const fragment = Uri$Uri$fragment(uri);
    if (Option$isSome(fragment)) {
      document.getElementById(Option$Some$0(fragment))?.scrollIntoView();
    }
  });

  window.dispatchEvent(new CustomEvent("modem-push", { detail: uri }));
};

export const do_replace = (uri) => {
  window.history.replaceState({}, "", to_string(uri));
  window.requestAnimationFrame(() => {
    const fragment = Uri$Uri$fragment(uri);
    if (Option$isSome(fragment)) {
      document.getElementById(Option$Some$0(fragment))?.scrollIntoView();
    }
  });

  window.dispatchEvent(new CustomEvent("modem-replace", { detail: uri }));
};

export const do_load = (uri) => {
  window.location.href = to_string(uri);
};

export const do_forward = (steps) => {
  if (steps < 1) return;

  for (let i = 0; i < steps; i++) {
    try {
      window.history.forward();
    } catch {
      continue;
    }
  }
};

export const do_back = (steps) => {
  if (steps < 1) return;

  for (let i = 0; i < steps; i++) {
    try {
      window.history.back();
    } catch {
      continue;
    }
  }
};

// UTILS -----------------------------------------------------------------------

const find_anchor = (el, event) => {
  if (!el || el.tagName === "BODY") {
    return null;
  } else if (el.tagName === "A") {
    return el;
  } else if (window.customElements.get(el.localName)) {
    return find_anchor_in_composed_path(event);
  } else {
    return find_anchor(el.parentElement, event);
  }
};

const find_anchor_in_composed_path = (event) => {
  const path = event.composedPath();

  for (let i = path.length - 1; i >= 0; i--) {
    const el = path[i];

    if (el?.tagName === "A") {
      return el;
    }
  }

  return null;
};

const uri_from_url = (url) => {
  return Uri$Uri(
    /* scheme   */ url.protocol ? Option$Some(url.protocol.slice(0, -1)) : Option$None(),
    /* userinfo */ Option$None(),
    /* host     */ url.hostname ? Option$Some(url.hostname) : Option$None(),
    /* port     */ url.port ? Option$Some(Number(url.port)) : Option$None(),
    /* path     */ url.pathname,
    /* query    */ url.search ? Option$Some(url.search.slice(1)) : Option$None(),
    /* fragment */ url.hash ? Option$Some(url.hash.slice(1)) : Option$None(),
  );
};
