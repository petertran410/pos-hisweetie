"use client";

import styles from "@/components/public-recipes/recipes.module.css";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className={`public-wrap ${styles.list}`}>
      <div className={styles.empty} role="alert">
        <h1>Chưa tải được công thức</h1>
        <p>Kết nối đang gián đoạn. Kiểm tra mạng rồi thử lại.</p>
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={reset}>
          Thử lại
        </button>
      </div>
    </main>
  );
}
