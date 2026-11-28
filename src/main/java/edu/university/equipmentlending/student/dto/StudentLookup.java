package edu.university.equipmentlending.student.dto;

import java.util.List;

public record StudentLookup(List<Student> items, List<Long> missingIds) { }
