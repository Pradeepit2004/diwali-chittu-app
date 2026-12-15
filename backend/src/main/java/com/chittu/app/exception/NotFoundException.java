package com.chittu.app.exception;

// Generic "record not found" error (HTTP 404), e.g. unknown payment or member id
public class NotFoundException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public NotFoundException(String detail) {
        super(detail);
    }
}
