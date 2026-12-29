import Link from "next/link";
import styles from "@/components/public-recipes/recipes.module.css";

export default function NotFound() {
  return (
    <main className={`public-wrap ${styles.list}`}>
      <div className={styles.empty}>
        <h1>Không tìm thấy công thức này</h1>
        <p>Công thức có thể đã đổi tên hoặc không còn công khai.</p>
        <Link className={`${styles.button} ${styles.primary}`} href="/cong-thuc">
          Xem tất cả công thức
        </Link>
      </div>
    </main>
  );
}
