import { motion } from "framer-motion";

export default function Header({ title, username, role, shopSettings }) {
  const shopName = shopSettings?.shop_name || "POS";
  const shopLogo = shopSettings?.logo || null;
  const shopAddress = shopSettings?.address || "";

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="
        w-full h-20 px-10
        flex items-center justify-between
        backdrop-blur-2xl
        bg-gradient-to-r from-white/60 via-blue-50/40 to-purple-50/40
        border-b border-white/30
        shadow-[0_8px_25px_rgba(0,0,0,0.05)]
      "
    >
      {/* LEFT SIDE — LOGO + SHOP NAME + PAGE TITLE */}
      <div className="flex items-center gap-4">
        {/* CIRCLE LOGO */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="w-12 h-12 rounded-full bg-white/60 backdrop-blur-md border border-white/50 shadow-md flex items-center justify-center overflow-hidden"
        >
          {shopLogo ? (
            <img
              src={shopLogo}
              alt="Shop Logo"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-xs text-gray-500">No Logo</span>
          )}
        </motion.div>

        {/* SHOP NAME + PAGE TITLE */}
        <div className="flex flex-col leading-tight">
          <h1 className="text-lg font-bold text-gray-900 tracking-wide">
            {shopName}
          </h1>

          {shopAddress && (
            <span className="text-xs text-gray-500 -mt-1">
              {shopAddress}
            </span>
          )}

          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25 }}
            className="text-sm text-gray-600"
          >
            {title}
          </motion.span>
        </div>
      </div>

      {/* RIGHT SIDE — USER INFORMATION */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35 }}
        className="text-gray-700 font-medium text-sm"
      >
        Logged in as{" "}
        <span className="text-blue-600 font-semibold">
          {username || role}
        </span>
      </motion.div>
    </motion.header>
  );
}
