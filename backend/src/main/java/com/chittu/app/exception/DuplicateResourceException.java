package com.chittu.app.exception;

public class DuplicateResourceException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public DuplicateResourceException(String detail) {
        super(detail);
    }
}
