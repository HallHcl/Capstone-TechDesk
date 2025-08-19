import React from 'react';

const Preloader = () => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/75">
      <div className="fixed inset-0 z-[9999] m-auto h-[80px] w-[80px] animate-spin rounded-[50%] border-[8px] border-solid border-[#f3f3f3] border-t-[#ff69b4] border-r-[#1900ff] bg-white/80"></div>
    </div>
  );
};

export default Preloader;
