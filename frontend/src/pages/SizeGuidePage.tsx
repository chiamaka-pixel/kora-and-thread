import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";

// TODO: Generic placeholder measurements — replace with real garment/body measurements.
type SizeRow = {
  size: string;
  bust: string;
  waist: string;
  hip: string;
};

const SIZE_TABLE: SizeRow[] = [
  { size: "XS", bust: "78–82", waist: "60–64", hip: "84–88" },
  { size: "S", bust: "83–87", waist: "65–69", hip: "89–93" },
  { size: "M", bust: "88–92", waist: "70–74", hip: "94–98" },
  { size: "L", bust: "93–97", waist: "75–79", hip: "99–103" },
  { size: "XL", bust: "98–102", waist: "80–84", hip: "104–108" },
];

export function SizeGuidePage() {
  usePageTitle("Size Guide");
  return (
    <div className="bg-bg">
      <header className="container-main pt-16 pb-12 lg:pt-20 text-center" aria-labelledby="size-guide-heading">
        <h1 id="size-guide-heading" className="font-serif font-medium text-4xl lg:text-5xl text-text mb-4">
          Size Guide
        </h1>
        <p className="text-muted text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
          Measurements are in centimetres. Find your usual size and you're set.
        </p>
      </header>

      <section className="container-main pb-16 lg:pb-24" aria-label="Size chart">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* TODO: Generic XS–XL chart — confirm these match actual product measurements. */}
          <div className="bg-muted-light rounded-xl p-6 sm:p-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[480px]">
                <caption className="sr-only">Size chart in centimetres</caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="py-3 pr-4 font-serif font-medium text-text">Size</th>
                    <th scope="col" className="py-3 px-4 font-serif font-medium text-text">Bust (cm)</th>
                    <th scope="col" className="py-3 px-4 font-serif font-medium text-text">Waist (cm)</th>
                    <th scope="col" className="py-3 pl-4 font-serif font-medium text-text">Hip (cm)</th>
                  </tr>
                </thead>
                <tbody>
                  {SIZE_TABLE.map((row) => (
                    <tr key={row.size} className="border-b border-border/60 last:border-none">
                      <th scope="row" className="py-3 pr-4 font-medium text-text">{row.size}</th>
                      <td className="py-3 px-4 text-muted">{row.bust}</td>
                      <td className="py-3 px-4 text-muted">{row.waist}</td>
                      <td className="py-3 pl-4 text-muted">{row.hip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-muted-light rounded-xl p-8">
            <h2 className="font-serif font-medium text-2xl text-text mb-3">Good to Know</h2>
            <ul className="text-muted leading-relaxed space-y-2" role="list">
              <li>The chart lists body measurements, not garment measurements.</li>
              <li>If you fall between two sizes, we recommend taking the larger one.</li>
              <li>Still unsure? <Link to="/contact" className="text-accent hover:text-accent-hover font-medium underline underline-offset-2">Contact us</Link> and we'll help you pick.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
