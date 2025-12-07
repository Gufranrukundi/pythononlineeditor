export default function Navbar() {
    return(
        <nav className="bg-grey-100 sticky z-20 top-0 start-0 w-full ">
            <div className="max-w-7xl flex flex-wrap items-center justify-between mx-auto px-4 py-2">
            <a
                href="https://online-codes.com"
                className="flex items-center space-x-3 rtl:space-x-reverse"
            >
                <span className="self-center text-xl  text-heading font-bold whitespace-nowrap">
                Python Code Editor
                </span>
            </a>
            <button
                data-collapse-toggle="navbar-multi-level-dropdown"
                type="button"
                className="inline-flex items-center p-2 w-10 h-10 justify-center text-sm text-body rounded-base md:hidden hover:bg-neutral-secondary-soft hover:text-heading focus:outline-none focus:ring-2 focus:ring-neutral-tertiary"
                aria-controls="navbar-multi-level-dropdown"
                aria-expanded="false"
            >
                <span className="sr-only">Open main menu</span>
                <svg
                className="w-6 h-6"
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                fill="none"
                viewBox="0 0 24 24"
                >
                <path
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="2"
                    d="M5 7h14M5 12h14M5 17h14"
                />
                </svg>
            </button>
            <div
                className="hidden w-full md:block md:w-auto"
                id="navbar-multi-level-dropdown"
            >
                <ul className="flex flex-col justify-center items-center font-medium p-4 md:p-0 mt-4 border border-default rounded-base bg-neutral-secondary-soft md:space-x-8 rtl:space-x-reverse md:flex-row md:mt-0 md:border-0 md:bg-neutral-primary">
                <li>
                    <a
                    href="#"
                    className="block py-2 px-3 bg-brand rounded md:bg-transparent md:text-fg-brand md:p-0"
                    aria-current="page"
                    >
                    Learn Python
                    </a>
                </li>
                <li>
                    <button
                    id="themeToggle"
                    className="theme-toggle cursor-pointer p-2 rounded-full mb-0 hover:bg-gray-200 transition"
                    aria-label="Toggle theme"
                    >
                    <svg
                        className="sun-icon"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <circle cx="12" cy="12" r="5"></circle>
                        <line x1="12" y1="1" x2="12" y2="3"></line>
                        <line x1="12" y1="21" x2="12" y2="23"></line>
                        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                        <line x1="1" y1="12" x2="3" y2="12"></line>
                        <line x1="21" y1="12" x2="23" y2="12"></line>
                        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                    </svg>
                    <svg
                        className="moon-icon hidden"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                    </svg>
                    </button>
                </li>
                </ul>
            </div>
            </div>
        </nav>
    )
}