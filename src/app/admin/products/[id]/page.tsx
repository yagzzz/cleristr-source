import { ProductEditor } from "../product-editor";
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return <ProductEditor id={(await params).id} />;
}
