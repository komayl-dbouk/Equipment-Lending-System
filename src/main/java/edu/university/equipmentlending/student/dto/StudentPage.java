package edu.university.equipmentlending.student.dto;

import java.util.List;

public record StudentPage(List<Student> items, int page, int size,
        long totalElements, long totalPages) { }
