#!/bin/bash

docker run --rm -ti \
    --user root \
    -e NB_UID=$(id -u) \
    -e NB_GID=$(id -g) \
    -p 127.0.0.1:8888:8888 \
    -v "$(pwd)":/home/jovyan/work \
    quay.io/jupyter/r-notebook:4aa9f4159aaf
