import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA：仅生产构建注册 Service Worker（离线可用 / 可安装到桌面）
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// 开发模式卫生：清掉同源残留的旧 Service Worker 与缓存。
// Service Worker 按「域名+端口」绑定——此前在同端口开发过的其他 PWA 项目
// （如喵瘦日记 Web 版）的离线缓存会抢占 localhost:5173 的页面，必须注销。
if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((rs) => {
    for (const r of rs) r.unregister();
  });
  if ("caches" in window) {
    caches.keys().then((ks) => {
      for (const k of ks) caches.delete(k);
    });
  }
}
