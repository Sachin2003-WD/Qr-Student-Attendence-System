package com.mentormatrix.repository;

import com.mentormatrix.entity.Batch;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BatchRepository extends JpaRepository<Batch, Long> {
    @EntityGraph(attributePaths = {"department"})
    Optional<Batch> findByBatchCodeAndDeletedFalse(String batchCode);

    @EntityGraph(attributePaths = {"department"})
    List<Batch> findByDeletedFalse();

    @EntityGraph(attributePaths = {"department"})
    List<Batch> findByDepartmentIdAndDeletedFalse(Long departmentId);

    @EntityGraph(attributePaths = {"department"})
    List<Batch> findByDepartmentNameIgnoreCaseAndDeletedFalse(String departmentName);

    @Override
    @EntityGraph(attributePaths = {"department"})
    Optional<Batch> findById(Long id);
    Page<Batch> findByCourseIdAndDeletedFalse(Long courseId, Pageable pageable);
    List<Batch> findByCourseIdAndDeletedFalse(Long courseId);

    @Query("SELECT b.department.id, COUNT(b.id) FROM Batch b WHERE b.deleted = false AND b.department IS NOT NULL GROUP BY b.department.id")
    List<Object[]> countBatchesByDepartmentId();
}
