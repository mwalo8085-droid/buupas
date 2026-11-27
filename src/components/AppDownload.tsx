export default function AppDownload() {
  return (
    <section className="mx-4 bg-brand py-5">
      <div className="mx-auto w-full max-w-[1170px] px-[15px]">
        <div className="flex flex-col items-center gap-8 py-4 lg:min-h-[531px] lg:flex-row lg:gap-0">
          <div className="w-full px-[15px] lg:w-1/2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/app/mobile_1.webp"
              alt="Download mobile app"
              width={384}
              height={450}
              loading="lazy"
              className="mx-auto h-[450px] w-[384px] max-w-full object-contain"
            />
          </div>

          <div className="w-full px-[15px] text-center lg:w-1/2 lg:text-left">
            <h2 className="mb-2.5 text-[30px] font-light leading-[33px] tracking-[0.33px] text-white">
              Download our app
            </h2>
            <p className="text-[15px] font-medium leading-6 text-white opacity-80">
              Book and manage your trips on the go. Be notified of our hot deals and offers.
            </p>

            <ul className="mt-6 flex justify-center lg:justify-start">
              <li>
                <a
                  href="https://play.google.com/store/apps/details?id=io.andronicus.buupass&hl=en"
                  className="relative inline-flex items-center rounded-[5px] bg-[#2b2b2b] p-[5px] shadow-[0_5px_15px_0_rgba(0,0,0,0.15)] transition-all duration-500 hover:bg-black"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/app/play-market.webp"
                    alt=""
                    width={30}
                    height={40}
                    loading="lazy"
                    className="mr-[17px] h-10 w-[30px] object-contain"
                  />
                  <span className="table text-[15px] leading-[21.4px] tracking-[0.75px] text-white/80">
                    Download on <br />
                    <span className="inline text-[15px] font-bold text-white">Play Store</span>
                  </span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
