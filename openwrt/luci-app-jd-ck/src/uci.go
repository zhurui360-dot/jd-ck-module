package main

import "os/exec"

func runUCI(key string) (string, error) {
	out, err := exec.Command("uci", "-q", "get", "jd_ck.main."+key).Output()
	return string(out), err
}
