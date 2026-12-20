.PHONY: start

# Depends on gosendeet-backend (VITE_API_BASE_URL) and whatsapp-agent
# (VITE_CHAT_API_BASE_URL) being up already - see the root makefile.
start:
	npm run dev
