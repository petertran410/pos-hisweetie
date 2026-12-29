import styles from "@/components/public-recipes/recipes.module.css";

export default function Loading() {
  return (
    <main aria-busy="true" aria-label="Đang tải công thức">
      <div className={`${styles.hero} ${styles.heroSkeleton}`} />
      <div className={`public-wrap ${styles.list}`}>
        <div className={styles.grid}>
          {Array.from({ length: 8 }, (_, index) => (
            <div className={styles.skeleton} key={index} />
          ))}
        </div>
      </div>
    </main>
  );
}
