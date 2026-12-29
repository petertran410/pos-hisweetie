import styles from "@/components/public-recipes/recipes.module.css";

export default function Loading() {
  return (
    <main className={`public-wrap ${styles.detail}`} aria-busy="true" aria-label="Đang tải công thức">
      <div className={styles.detailGrid}>
        <div className={styles.skeleton} />
        <div className={styles.skeleton} />
      </div>
    </main>
  );
}
