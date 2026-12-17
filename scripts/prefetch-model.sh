#!/usr/bin/env bash
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cache="$repo/.workshop-models"
model=qwen2.5-0.5b-instruct
revision=7ae557604adf67be50417f59c2c2f167def9a775
weights_bytes=988097824
weights_sha=fdf756fa7fcbe7404d5c60e26bff1a0c8b8aa1f72ced49e7dd0210fe288fb7fe
files=(config.json generation_config.json merges.txt tokenizer.json tokenizer_config.json vocab.json LICENSE model.safetensors)
target="$cache/$model"

# A revision marker is written only after the snapshot is complete and verified.
if [[ -f "$target/.workshop-revision" && "$(< "$target/.workshop-revision")" == "$revision" ]]; then
  complete=true
  for file in "${files[@]}"; do
    [[ -s "$target/$file" ]] || complete=false
  done
  if [[ "$complete" == true ]] && (( $(wc -c < "$target/model.safetensors") == weights_bytes )); then
    printf 'Using cached Qwen model in %s\n' "$target"
    exit 0
  fi
fi

umask 022
mkdir -p "$target"
staging=$(mktemp -d "$cache/.download.XXXXXX")
trap 'rm -rf -- "$staging"' EXIT
base="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/resolve/$revision"
printf 'Downloading Qwen weights and tokenizer once to %s\n' "$target"
for file in "${files[@]}"; do
  curl --fail --show-error --location --retry 3 "$base/$file" --output "$staging/$file"
done
if command -v sha256sum >/dev/null; then
  read -r actual_sha _ < <(sha256sum "$staging/model.safetensors")
else
  read -r actual_sha _ < <(shasum -a 256 "$staging/model.safetensors")
fi
if [[ "$actual_sha" != "$weights_sha" ]]; then
  printf 'The downloaded Qwen weights failed checksum verification.\n' >&2
  exit 1
fi

# Publish completed files before the marker so a failed prefetch can be retried.
mv "${files[@]/#/$staging/}" "$target/"
printf '%s\n' "$revision" > "$staging/.workshop-revision"
mv "$staging/.workshop-revision" "$target/"
