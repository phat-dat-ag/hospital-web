import { money } from '@/features/outpatient/contracts';

import type {
  PrescribedItem,
  PricedItem,
  PurchaseReview,
  SaleReceipt,
} from './contracts';

const itemIssues: Record<string, string> = {
  PHARMACY_INSUFFICIENT_STOCK:
    'Không đủ tồn kho. Kiểm tra nguồn cung rồi tải lại báo giá.',
  PHARMACY_PRICE_UNAVAILABLE:
    'Chưa có giá bán. Hãy liên hệ bộ phận phụ trách danh mục thuốc.',
  PHARMACY_STOCK_UNIT_MISMATCH:
    'Đơn vị kê khác đơn vị tồn kho. Hãy đối chiếu với bác sĩ kê đơn.',
  PHARMACY_FRACTIONAL_VND:
    'Thành tiền lẻ dưới một đồng. Hãy liên hệ bộ phận phụ trách giá.',
  PHARMACY_EMPTY_PRESCRIPTION: 'Đơn thiếu thuốc. Hãy liên hệ bác sĩ kê đơn.',
  PHARMACY_AMOUNT_OUT_OF_RANGE:
    'Tổng tiền vượt giới hạn. Hãy liên hệ bộ phận phụ trách nhà thuốc.',
};

export function itemLabel(item: PrescribedItem) {
  const { genericName, brandName, strength } = item.medication;

  return [genericName, brandName, strength].filter(Boolean).join(' · ');
}

function PricedItems({ items }: { items: PricedItem[] }) {
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Chi tiết giá từng thuốc"
    >
      <table className="w-full min-w-96 text-left">
        <thead>
          <tr>
            <th scope="col">Thuốc</th>
            <th scope="col">Số lượng kê</th>
            <th scope="col">Đơn giá</th>
            <th scope="col">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {items.map(({ item, unitPriceVnd, lineTotalVnd }) => (
            <tr key={item.itemId}>
              <td>{itemLabel(item)}</td>
              <td>
                {item.quantity.toLocaleString('vi-VN')} {item.quantityUnit}
              </td>
              <td>{unitPriceVnd == null ? 'Chưa có' : money(unitPriceVnd)}</td>
              <td>{lineTotalVnd == null ? 'Chưa có' : money(lineTotalVnd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function QuoteDetails({ review }: { review: PurchaseReview }) {
  return (
    <>
      <h4>Báo giá trọn đơn {review.prescription.prescriptionNumber}</h4>

      <PricedItems items={review.prices} />

      {review.totalVnd != null && (
        <p>
          Tổng tiền thuốc <strong>{money(review.totalVnd)}</strong>
        </p>
      )}

      {!!review.blockers.length && (
        <div>
          <strong>Chưa thể mua trọn đơn</strong>

          <ul>
            {review.blockers.map(({ itemId, code }, index) => {
              const item = review.prescription.items.find(
                (entry) => entry.itemId === itemId,
              );

              return (
                <li key={`${itemId}-${code}-${index}`}>
                  {item && <strong>{itemLabel(item)} · </strong>}
                  {Object.hasOwn(itemIssues, code)
                    ? itemIssues[code]
                    : 'Hãy đề nghị bộ phận phụ trách kiểm tra đơn thuốc.'}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}

export function ReceiptDetails({ receipt }: { receipt: SaleReceipt }) {
  return (
    <div className="wrap-anywhere">
      <h4 role="status">
        Đã cấp thuốc · Biên nhận đơn {receipt.prescriptionNumber}
      </h4>

      <p>Phòng kê đơn {receipt.roomCode}</p>

      <PricedItems items={receipt.items} />

      <p>
        Đã thanh toán tiền thuốc <strong>{money(receipt.paidVnd)}</strong>
      </p>

      <p>Mã thanh toán {receipt.paymentReference}</p>

      <p>
        Thời điểm cấp thuốc{' '}
        {new Date(receipt.completedAt).toLocaleString('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh',
        })}
      </p>
    </div>
  );
}
