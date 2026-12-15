package com.chittu.app.exception;

public class ResourceNotFoundException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public ResourceNotFoundException(String detail) {
        super(detail);
    }
}
