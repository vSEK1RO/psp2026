IMAGE := agent
STATE := agent-state
STATE-LOCAL := agent-state-local
STATE-2 := agent-state-2
PROJECT_DIR ?= $(PWD)

.PHONY: build signin run

build:
	podman build -t "$(IMAGE)" "$(CURDIR)"
	podman volume create --ignore "$(STATE)"
	podman volume create --ignore "$(STATE-2)"
	podman volume create --ignore "$(STATE-LOCAL)"

run:
	podman run --rm -it \
		--user 0:0 \
		--userns=keep-id:uid=0,gid=0 \
		--cap-drop=all \
		--security-opt=no-new-privileges \
		--pids-limit=1024 \
		--memory=8g \
		--cpus=4 \
		-e TERM \
		-e COLORTERM \
		--tz=Europe/Helsinki \
		-v "$(STATE):/root/.codex:U" \
		-v "$(STATE-2):/root/.claude:U" \
		-v "$(STATE-LOCAL):/root/.local:U" \
		-v "$(PROJECT_DIR):/workspace:rw" \
		"$(IMAGE)"

#-v "$(HOME)/.config/opencode/:/root/.config/opencode/:U" 
#-v "$(HOME)/.local/share/opencode:/root/.local/share/opencode:U" 

# run-ro:
# 	podman run --rm -it \
# 		--user 0:0 \
# 		--userns=keep-id:uid=0,gid=0 \
# 		--cap-drop=all \
# 		--security-opt=no-new-privileges \
# 		--pids-limit=1024 \
# 		--memory=8g \
# 		--cpus=4 \
# 		-e TERM \
# 		-e COLORTERM \
# 		-v "$(STATE):/root/.codex:U" \
# 		-v "$(STATE-2):/root/.claude:U" \
# 		-v "$(PROJECT_DIR):/workspace:ro" \
# 		"$(IMAGE)"
		
#--userns=keep-id:uid=1000,gid=1000 \
