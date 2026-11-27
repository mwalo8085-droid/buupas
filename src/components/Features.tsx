const FEATURES = [
  {
    icon: "/images/features/payments.webp",
    title: "Flexible payments",
    body: "Pay with M-pesa, Airtel, credit cards or bank transfers. We have you fully covered.",
  },
  {
    icon: "/images/features/support.webp",
    title: "Great customer care",
    body: "Get excellent customer service available 8:00 AM to 10:00 PM, via phone, chat or email.",
  },
  {
    icon: "/images/features/convenience.webp",
    title: "Enjoy convenience",
    body: "Book anytime from the convenience of your office, home, school, or market.",
  },
];

export default function Features() {
  return (
    <section className="mt-2.5 bg-white py-5 lg:py-[30px]">
      <div className="mx-auto flex w-full max-w-[1320px] flex-col px-[15px] lg:flex-row">
        {FEATURES.map(({ icon, title, body }) => (
          <div key={title} className="w-full py-5 lg:w-1/3 lg:pb-[21px]">
            <div className="flex items-start gap-4 px-[15px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={icon} alt="" height={45} className="mt-5 h-[45px] w-auto shrink-0" />
              <div className="text-left">
                <h5 className="mb-1 text-[16px] font-medium leading-6 tracking-[0.33px] text-[#252a31]">
                  {title}
                </h5>
                <p className="text-[15px] font-medium leading-[25.5px] text-black/80">{body}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
